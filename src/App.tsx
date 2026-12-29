import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  fetchCatalog,
  fetchLog,
  fetchStatus,
  type Catalog,
  type LogEvent,
  type Status,
} from '@/lib/api'
import { fallbackCatalog } from '@/lib/catalog'

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('en-HK', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Hong_Kong',
  })
}

function formatUptime(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  if (minutes < 1) return `${seconds}s`
  const hours = Math.floor(minutes / 60)
  if (hours < 1) return `${minutes}m ${seconds % 60}s`
  return `${hours}h ${minutes % 60}m`
}

function expandJsonStrings(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        return expandJsonStrings(JSON.parse(trimmed) as unknown)
      } catch {
        return value
      }
    }
    return value
  }
  if (Array.isArray(value)) return value.map(expandJsonStrings)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [key, expandJsonStrings(nested)]),
    )
  }
  return value
}

function pretty(value: unknown) {
  return JSON.stringify(expandJsonStrings(value), null, 2)
}

export default function App() {
  const [status, setStatus] = useState<Status | null>(null)
  const [catalog, setCatalog] = useState<Catalog>(fallbackCatalog)
  const [events, setEvents] = useState<LogEvent[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [live, setLive] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [nextStatus, nextCatalog, nextLog] = await Promise.all([
          fetchStatus(),
          fetchCatalog(),
          fetchLog(),
        ])
        if (cancelled) return
        setStatus(nextStatus)
        setCatalog(nextCatalog)
        setEvents(nextLog.events)
        setError(null)
      } catch (cause) {
        if (cancelled) return
        setError(cause instanceof Error ? cause.message : 'Could not reach Echo Bench.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    const poll = window.setInterval(() => {
      void fetchStatus()
        .then((next) => {
          if (!cancelled) setStatus(next)
        })
        .catch(() => undefined)
    }, 4000)

    const source = new EventSource('/api/events')
    source.addEventListener('snapshot', (event) => {
      const payload = JSON.parse((event as MessageEvent).data) as {
        events: LogEvent[]
        status: Status
      }
      setEvents(payload.events)
      setStatus(payload.status)
      setLive(true)
      setError(null)
    })
    source.addEventListener('call', (event) => {
      const payload = JSON.parse((event as MessageEvent).data) as LogEvent
      setEvents((current) => [...current.filter((item) => item.id !== payload.id), payload])
      setSelectedId(payload.id)
    })
    source.onerror = () => {
      setLive(false)
    }

    return () => {
      cancelled = true
      window.clearInterval(poll)
      source.close()
    }
  }, [])

  const selected = useMemo(
    () => events.find((event) => event.id === selectedId) ?? events.at(-1) ?? null,
    [events, selectedId],
  )

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Local mock MCP</p>
            <h1 className="text-2xl font-medium tracking-tight">Echo Bench</h1>
            <p className="max-w-xl text-sm text-muted-foreground">
              Connect Cursor, call <code className="font-mono">echo</code>, and watch the same request land here.
              This page is read-only. Tools and sample replies stay fixed in this first draft.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={error ? 'destructive' : 'secondary'}>
              {error ? 'Offline' : loading ? 'Starting' : 'Listening'}
            </Badge>
            <Badge variant={live ? 'default' : 'outline'}>{live ? 'Live log' : 'Log paused'}</Badge>
            <Badge variant="outline">{status?.mode ?? 'idle'} mode</Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 overflow-x-hidden px-4 py-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <section className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Connection</CardTitle>
              <CardDescription>Cursor can start this process, or you can point it at the local HTTP endpoint.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {loading ? (
                <p className="text-muted-foreground">Checking the mock server…</p>
              ) : error ? (
                <div className="space-y-2">
                  <p className="text-destructive">{error}</p>
                  <p className="text-muted-foreground">
                    Live status needs the local Echo Bench process. Run <code className="font-mono">npm run dev</code> or
                    connect Cursor, then reload. The catalog below still lists what this mock exposes.
                  </p>
                </div>
              ) : (
                <>
                  <Row label="Server" value={`${status?.name} ${status?.version}`} />
                  <Row label="Uptime" value={status ? formatUptime(status.uptimeMs) : '—'} />
                  <Row label="HTTP MCP" value={status?.httpUrl ? `${status.httpUrl}${status.mcpPath}` : '—'} />
                  <Row label="Calls" value={String(status?.eventCount ?? 0)} />
                  <Row
                    label="Last event"
                    value={status?.lastEventName ? `${status.lastEventName}` : 'None yet'}
                  />
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>What this mock exposes</CardTitle>
              <CardDescription>A small MCP tour: two tools, one resource, one prompt.</CardDescription>
            </CardHeader>
            <CardContent>
              {catalog ? (
                <Tabs defaultValue="tools">
                  <TabsList>
                    <TabsTrigger value="tools">Tools</TabsTrigger>
                    <TabsTrigger value="resources">Resource</TabsTrigger>
                    <TabsTrigger value="prompts">Prompt</TabsTrigger>
                  </TabsList>
                  <TabsContent value="tools" className="space-y-3 pt-3">
                    {catalog.tools.map((tool) => (
                      <CatalogItem
                        key={tool.name}
                        title={tool.title}
                        name={tool.name}
                        description={tool.description}
                        detail={tool.input}
                      />
                    ))}
                  </TabsContent>
                  <TabsContent value="resources" className="space-y-3 pt-3">
                    {catalog.resources.map((resource) => (
                      <CatalogItem
                        key={resource.uri}
                        title={resource.title}
                        name={resource.uri}
                        description={resource.description}
                        detail={resource.mimeType}
                      />
                    ))}
                  </TabsContent>
                  <TabsContent value="prompts" className="space-y-3 pt-3">
                    {catalog.prompts.map((prompt) => (
                      <CatalogItem
                        key={prompt.name}
                        title={prompt.title}
                        name={prompt.name}
                        description={prompt.description}
                        detail={prompt.arguments}
                      />
                    ))}
                  </TabsContent>
                </Tabs>
              ) : (
                <p className="text-sm text-muted-foreground">Catalog loads after the server answers.</p>
              )}
            </CardContent>
          </Card>
        </section>

        <Card className="min-h-[32rem] min-w-0 overflow-hidden">
          <CardHeader className="gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Live call log</CardTitle>
                <CardDescription>
                  Tool calls, resource reads, and prompt fetches appear here as they happen.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedId(null)
                }}
              >
                Latest
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <ScrollArea className="h-[28rem] min-w-0 rounded-lg border">
              {events.length === 0 ? (
                <div className="space-y-2 p-4 text-sm text-muted-foreground">
                  <p>No MCP calls yet.</p>
                  <p>
                    In Cursor, ask it to call <code className="font-mono">echo</code> with a short message.
                    The reply should start with <code className="font-mono">echo:</code>.
                  </p>
                </div>
              ) : (
                <ul className="divide-y">
                  {[...events].reverse().map((event) => (
                    <li key={event.id}>
                      <button
                        type="button"
                        aria-pressed={selected?.id === event.id}
                        onClick={() => setSelectedId(event.id)}
                        className={`flex w-full min-w-0 flex-col gap-1 px-3 py-2 text-left text-sm hover:bg-muted ${
                          selected?.id === event.id ? 'bg-muted' : ''
                        }`}
                      >
                        <span className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <span className="font-medium">{event.name}</span>
                          <span className="text-xs text-muted-foreground">{formatTime(event.at)}</span>
                        </span>
                        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{event.kind}</span>
                          <span>{event.transport}</span>
                          <span>{event.ok ? 'ok' : 'error'}</span>
                          <span>{event.durationMs}ms</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>

            <div className="min-h-[28rem] min-w-0 overflow-hidden rounded-lg border p-3">
              {selected ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{selected.kind}</Badge>
                    <Badge variant="outline">{selected.transport}</Badge>
                    <Badge variant={selected.ok ? 'secondary' : 'destructive'}>
                      {selected.ok ? 'ok' : 'error'}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs tracking-wide text-muted-foreground uppercase">Request</p>
                    <pre className="mt-1 max-w-full overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-words">
                      {pretty(selected.request)}
                    </pre>
                  </div>
                  <Separator />
                  <div>
                    <p className="text-xs tracking-wide text-muted-foreground uppercase">Response</p>
                    <pre className="mt-1 max-w-full overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-words">
                      {pretty(selected.response)}
                    </pre>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Select a call to inspect the request and response. The newest call opens automatically.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 font-mono text-xs break-all sm:max-w-[14rem] sm:text-right">{value}</span>
    </div>
  )
}

function CatalogItem({
  title,
  name,
  description,
  detail,
}: {
  title: string
  name: string
  description: string
  detail: string
}) {
  return (
    <div className="space-y-1">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{title}</p>
        <code className="font-mono text-xs break-all text-muted-foreground">{name}</code>
      </div>
      <p className="text-muted-foreground">{description}</p>
      <p className="font-mono text-xs">{detail}</p>
    </div>
  )
}
