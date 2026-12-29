import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { DEFAULT_HTTP_PORT } from './catalog.js'

const mode = process.argv.includes('--stdio') ? 'stdio' : 'http'
const httpUrl = process.env.MCP_HTTP_URL ?? `http://127.0.0.1:${DEFAULT_HTTP_PORT}/mcp`

const client = new Client({ name: 'echo-bench-prove', version: '0.1.0' })
const transport =
  mode === 'stdio'
    ? new StdioClientTransport({
        command: 'npx',
        args: ['tsx', 'server/stdio.ts'],
      })
    : new StreamableHTTPClientTransport(new URL(httpUrl))

await client.connect(transport)

const tools = await client.listTools()
const resources = await client.listResources()
const prompts = await client.listPrompts()
const echo = await client.callTool({
  name: 'echo',
  arguments: { message: 'hello from prove' },
})
const added = await client.callTool({
  name: 'add',
  arguments: { a: 2, b: 3 },
})
const status = await client.readResource({ uri: 'bench://status' })
const prompt = await client.getPrompt({
  name: 'prove-echo',
  arguments: { message: 'pipe check' },
})

const echoText = echo.content.find((block) => block.type === 'text')?.text
const addText = added.content.find((block) => block.type === 'text')?.text
const statusText = status.contents.find((block) => 'text' in block)?.text

if (echoText !== 'echo: hello from prove') {
  throw new Error(`Unexpected echo reply: ${echoText}`)
}
if (addText !== '5') {
  throw new Error(`Unexpected add reply: ${addText}`)
}
if (!tools.tools.some((tool) => tool.name === 'echo')) {
  throw new Error('echo tool missing')
}

console.log(
  JSON.stringify(
    {
      mode,
      tools: tools.tools.map((tool) => tool.name),
      resources: resources.resources.map((resource) => resource.uri),
      prompts: prompts.prompts.map((item) => item.name),
      echo: echoText,
      add: addText,
      prompt: prompt.messages[0],
      status: statusText,
    },
    null,
    2,
  ),
)

await client.close()
