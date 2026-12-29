export type TransportName = 'stdio' | 'http'

export type LogKind = 'tool' | 'resource' | 'prompt'

export type LogEvent = {
  id: string
  at: string
  transport: TransportName
  kind: LogKind
  name: string
  ok: boolean
  durationMs: number
  request: unknown
  response: unknown
}

type Listener = (event: LogEvent) => void

const MAX_EVENTS = 200

const startedAt = new Date()
const events: LogEvent[] = []
const listeners = new Set<Listener>()

let runtimeMode: TransportName | 'idle' = 'idle'
let httpUrl: string | null = null
let uiUrl: string | null = null

export function setRuntime(next: {
  mode: TransportName | 'idle'
  httpUrl?: string | null
  uiUrl?: string | null
}) {
  runtimeMode = next.mode
  if (next.httpUrl !== undefined) httpUrl = next.httpUrl
  if (next.uiUrl !== undefined) uiUrl = next.uiUrl
}

export function recordEvent(input: Omit<LogEvent, 'id' | 'at'>): LogEvent {
  const event: LogEvent = {
    ...input,
    id: `${Date.now()}-${events.length + 1}`,
    at: new Date().toISOString(),
  }
  events.push(event)
  if (events.length > MAX_EVENTS) events.shift()
  for (const listener of listeners) listener(event)
  return event
}

export function listEvents(): LogEvent[] {
  return [...events]
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getStatus() {
  const last = events.at(-1) ?? null
  return {
    name: 'echo-bench',
    version: '0.1.0',
    startedAt: startedAt.toISOString(),
    uptimeMs: Date.now() - startedAt.getTime(),
    mode: runtimeMode,
    httpUrl,
    uiUrl,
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

export async function timed<T>(
  meta: { transport: TransportName; kind: LogKind; name: string; request: unknown },
  work: () => Promise<T> | T,
): Promise<T> {
  const started = Date.now()
  try {
    const response = await work()
    recordEvent({
      ...meta,
      ok: true,
      durationMs: Date.now() - started,
      response,
    })
    return response
  } catch (error) {
    recordEvent({
      ...meta,
      ok: false,
      durationMs: Date.now() - started,
      response: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}
