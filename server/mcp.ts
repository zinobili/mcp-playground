import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { catalog, SERVER_NAME, SERVER_VERSION } from './catalog'
import { getStatus, timed, type TransportName } from './log'

type Timed = <T>(
  meta: { transport: TransportName; kind: 'tool' | 'resource' | 'prompt'; name: string; request: unknown },
  work: () => Promise<T> | T,
) => Promise<T>

type StatusReader = () => ReturnType<typeof getStatus> | Promise<ReturnType<typeof getStatus>>

export function createMockServer(
  transport: TransportName,
  options?: { timed?: Timed; getStatus?: StatusReader },
): McpServer {
  const run = options?.timed ?? timed
  const readStatus = options?.getStatus ?? getStatus
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  })

  server.registerTool(
    'echo',
    {
      title: 'Echo',
      description: catalog.tools[0].description,
      inputSchema: z.object({
        message: z.string().describe('Text to send back unchanged'),
      }),
    },
    async ({ message }) =>
      run({ transport, kind: 'tool', name: 'echo', request: { message } }, () => ({
        content: [{ type: 'text' as const, text: `echo: ${message}` }],
      })),
  )

  server.registerTool(
    'add',
    {
      title: 'Add',
      description: catalog.tools[1].description,
      inputSchema: z.object({
        a: z.number().describe('First number'),
        b: z.number().describe('Second number'),
      }),
    },
    async ({ a, b }) =>
      run({ transport, kind: 'tool', name: 'add', request: { a, b } }, () => ({
        content: [{ type: 'text' as const, text: String(a + b) }],
      })),
  )

  server.registerResource(
    'status',
    'bench://status',
    {
      title: catalog.resources[0].title,
      description: catalog.resources[0].description,
      mimeType: 'application/json',
    },
    async (uri) =>
      run({ transport, kind: 'resource', name: 'status', request: { uri: uri.href } }, async () => ({
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(await readStatus(), null, 2),
          },
        ],
      })),
  )

  server.registerPrompt(
    'prove-echo',
    {
      title: catalog.prompts[0].title,
      description: catalog.prompts[0].description,
      argsSchema: z.object({
        message: z.string().optional().describe('Optional text for the echo tool'),
      }),
    },
    async ({ message }) =>
      run(
        { transport, kind: 'prompt', name: 'prove-echo', request: { message: message ?? null } },
        () => {
          const text = message?.trim() || 'hello from echo-bench'
          return {
            messages: [
              {
                role: 'user' as const,
                content: {
                  type: 'text' as const,
                  text: `Call the echo tool with {"message":"${text}"} and tell me exactly what came back.`,
                },
              },
            ],
          }
        },
      ),
  )

  return server
}
