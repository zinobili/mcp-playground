export type LogKind = 'tool' | 'resource' | 'prompt'

export type LogEvent = {
  id: string
  at: string
  transport: 'stdio' | 'http'
  kind: LogKind
  name: string
  ok: boolean
  durationMs: number
  request: unknown
  response: unknown
}

export type Status = {
  name: string
  version: string
  startedAt: string
  uptimeMs: number
  mode: 'stdio' | 'http' | 'idle'
  httpUrl: string | null
  uiUrl: string | null
  mcpPath: string
  eventCount: number
  lastEventAt: string | null
  lastEventName: string | null
  counts: {
    tool: number
    resource: number
    prompt: number
  }
}

export type Catalog = {
  tools: Array<{
    name: string
    title: string
    description: string
    input: string
  }>
  resources: Array<{
    name: string
    uri: string
    title: string
    description: string
    mimeType: string
  }>
  prompts: Array<{
    name: string
    title: string
    description: string
    arguments: string
  }>
}

async function readJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`)
  }
  return (await response.json()) as T
}

export function fetchStatus() {
  return readJson<Status>('/api/status')
}

export function fetchCatalog() {
  return readJson<Catalog>('/api/catalog')
}

export function fetchLog() {
  return readJson<{ events: LogEvent[] }>('/api/log')
}
