import { startHttpServer } from './http'
import { setRuntime } from './log'

setRuntime({ mode: 'http' })

const serveUi = process.env.MCP_SERVE_UI !== '0'
const started = await startHttpServer({ serveUi })

console.error(
  `echo-bench HTTP MCP listening on ${started.httpUrl}/mcp` +
    (started.servedUi ? ` · log page ${started.uiUrl}` : ` · log page ${started.uiUrl}`),
)
