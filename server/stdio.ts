import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { startHttpServer } from './http'
import { setRuntime } from './log'
import { createMockServer } from './mcp'

setRuntime({ mode: 'stdio' })

const handle = serveStdio(() => createMockServer('stdio'))
console.error('echo-bench MCP server running on stdio')

try {
  const started = await startHttpServer({ serveUi: true })
  console.error(`echo-bench log page: ${started.uiUrl}`)
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`echo-bench log page unavailable (${message}). MCP stdio is still running.`)
}

process.on('SIGINT', () => {
  void handle.close()
})
