import { sql } from '@/lib/db'
import type { LogEvent, LogKind, Status } from '@/lib/api'

const MAX_EVENTS = 200

type EventRow = {
  id: string
  at: Date | string
  transport: 'stdio' | 'http'
  kind: LogKind
  name: string
  ok: boolean
  duration_ms: number
  request: unknown
  response: unknown
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

function toEvent(row: EventRow): LogEvent {
  return {
    id: row.id,
    at: toIso(row.at),
    transport: row.transport,
    kind: row.kind,
    name: row.name,
    ok: row.ok,
    durationMs: row.duration_ms,
    request: row.request,
    response: row.response,
  }
}

export async function listStoredEvents(): Promise<LogEvent[]> {
  const rows = await sql<EventRow>(
    `select id, at, transport, kind, name, ok, duration_ms, request, response
     from mcp_events
     order by at asc
     limit $1`,
    [MAX_EVENTS],
  )
  return rows.map(toEvent)
}

export async function recordStoredEvent(input: Omit<LogEvent, 'id' | 'at'>): Promise<LogEvent> {
  const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const rows = await sql<EventRow>(
    `insert into mcp_events (id, transport, kind, name, ok, duration_ms, request, response)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)
     returning id, at, transport, kind, name, ok, duration_ms, request, response`,
    [
      id,
      input.transport,
      input.kind,
      input.name,
      input.ok,
      input.durationMs,
      JSON.stringify(input.request),
      JSON.stringify(input.response),
    ],
  )
  await sql(
    `delete from mcp_events
     where id in (
       select id from mcp_events
       order by at desc
       offset $1
     )`,
    [MAX_EVENTS],
  )
  return toEvent(rows[0])
}

export async function getStoredStatus(): Promise<Status> {
  const runtime = await sql<{ started_at: Date | string }>('select started_at from mcp_runtime where id = 1')
  const startedAt = runtime[0] ? toIso(runtime[0].started_at) : new Date().toISOString()
  const events = await listStoredEvents()
  const last = events.at(-1) ?? null
  return {
    name: 'echo-bench',
    version: '0.1.0',
    startedAt,
    uptimeMs: Date.now() - new Date(startedAt).getTime(),
    mode: 'http',
    httpUrl: null,
    uiUrl: null,
    mcpPath: '/mcp',
    eventCount: events.length,
    lastEventAt: last?.at ?? null,
    lastEventName: last?.name ?? null,
    counts: {
      tool: events.filter((event) => event.kind === 'tool').length,
      resource: events.filter((event) => event.kind === 'resource').length,
      prompt: events.filter((event) => event.kind === 'prompt').length,
    },
  }
}

export async function timedStored<T>(
  meta: { transport: 'stdio' | 'http'; kind: LogKind; name: string; request: unknown },
  work: () => Promise<T> | T,
): Promise<T> {
  const started = Date.now()
  try {
    const response = await work()
    await recordStoredEvent({
      ...meta,
      ok: true,
      durationMs: Date.now() - started,
      response,
    })
    return response
  } catch (error) {
    await recordStoredEvent({
      ...meta,
      ok: false,
      durationMs: Date.now() - started,
      response: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}
