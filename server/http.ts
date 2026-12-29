import { existsSync } from 'node:fs'
import path from 'node:path'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node'
import express from 'express'
import { catalog, DEFAULT_HTTP_PORT, SERVER_NAME } from './catalog.js'
import { getStatus, listEvents, setRuntime, subscribe } from './log.js'
import { createMockServer } from './mcp.js'

const repoRoot = path.resolve(import.meta.dirname, '..')
const distDir = path.join(repoRoot, 'dist')

export function resolveBind() {
  const hostedPort = process.env.PORT
  const port = Number(hostedPort || process.env.MCP_HTTP_PORT || DEFAULT_HTTP_PORT)
  const host = hostedPort ? '0.0.0.0' : '127.0.0.1'
  return { host, port }
}

function refuseCrossSiteWrites(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next()
    return
  }
  const site = req.get('sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') {
    res.status(403).json({ error: 'Cross-site writes are refused.' })
    return
  }
  next()
}

export async function startHttpServer(options?: { serveUi?: boolean }) {
  const { host, port } = resolveBind()
  const httpUrl = `http://127.0.0.1:${port}`
  const uiUrl = options?.serveUi === false ? process.env.MCP_UI_URL ?? 'http://127.0.0.1:43148' : httpUrl

  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '1mb' }))
  app.use(refuseCrossSiteWrites)

  const handler = createMcpHandler(() => createMockServer('http'))
  const nodeHandler = toNodeHandler(handler)
  const validateHost = localhostHostValidation()
  const validateOrigin = localhostOriginValidation()
  const localOnly = host === '127.0.0.1'

  app.all('/mcp', (req, res) => {
    if (localOnly && (!validateHost(req, res) || !validateOrigin(req, res))) return
    void nodeHandler(req, res, req.body)
  })

  app.get('/api/status', (_req, res) => {
    res.json(getStatus())
  })

  app.get('/api/catalog', (_req, res) => {
    res.json(catalog)
  })

  app.get('/api/log', (_req, res) => {
    res.json({ events: listEvents() })
  })

  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders()
    res.write(`event: snapshot\ndata: ${JSON.stringify({ events: listEvents(), status: getStatus() })}\n\n`)

    const unsubscribe = subscribe((event) => {
      res.write(`event: call\ndata: ${JSON.stringify(event)}\n\n`)
    })

    const heartbeat = setInterval(() => {
      res.write(`event: ping\ndata: ${JSON.stringify({ at: new Date().toISOString() })}\n\n`)
    }, 15000)

    req.on('close', () => {
      clearInterval(heartbeat)
      unsubscribe()
    })
  })

  const shouldServeUi = options?.serveUi !== false && existsSync(path.join(distDir, 'index.html'))
  if (shouldServeUi) {
    app.use(express.static(distDir))
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'))
    })
  } else {
    app.get('/', (_req, res) => {
      res
        .status(200)
        .type('html')
        .send(`<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>${SERVER_NAME}</title></head>
  <body style="font-family: sans-serif; max-width: 40rem; margin: 3rem auto; line-height: 1.5;">
    <h1>Echo Bench is running</h1>
    <p>The MCP endpoint is up at <code>/mcp</code>. The log page is served by Vite during development, or from <code>dist</code> after <code>npm run build</code>.</p>
    <p>Open <a href="${uiUrl}">${uiUrl}</a> if the UI is already running.</p>
  </body>
</html>`)
    })
  }

  await new Promise<void>((resolve, reject) => {
    const server = app.listen(port, host)
    server.once('listening', () => resolve())
    server.once('error', reject)
  })

  setRuntime({
    mode: getStatus().mode === 'stdio' ? 'stdio' : 'http',
    httpUrl,
    uiUrl: shouldServeUi ? httpUrl : uiUrl,
  })

  return { host, port, httpUrl, uiUrl: shouldServeUi ? httpUrl : uiUrl, servedUi: shouldServeUi }
}
