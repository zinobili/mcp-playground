import { getStoredStatus } from '@/lib/event-store'

export async function GET() {
  return Response.json(await getStoredStatus())
}
