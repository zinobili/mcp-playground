import { listStoredEvents } from '@/lib/event-store'

export async function GET() {
  return Response.json({ events: await listStoredEvents() })
}
