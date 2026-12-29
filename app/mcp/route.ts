import { createMcpHandler } from '@modelcontextprotocol/server'
import { getStoredStatus, timedStored } from '@/lib/event-store'
import { createMockServer } from '../../server/mcp'

const handler = createMcpHandler(() =>
  createMockServer('http', {
    timed: timedStored,
    getStatus: getStoredStatus,
  }),
)

function refuseCrossSiteWrite(request: Request) {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    return null
  }
  const site = request.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') {
    return Response.json({ error: 'Cross-site writes are refused.' }, { status: 403 })
  }
  return null
}

async function handle(request: Request) {
  const refused = refuseCrossSiteWrite(request)
  if (refused) return refused
  return handler.fetch(request)
}

export { handle as GET, handle as POST, handle as DELETE }
