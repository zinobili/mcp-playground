# Echo Bench

Echo Bench is a local mock [MCP](https://modelcontextprotocol.io/) server. Connect it from Cursor, call a tool, and watch the same request appear on a read-only log page in your browser.

The first job is a pipe check: send a message to `echo` and get `echo: …` back.

You need **Node.js 20 or later**.

## How the pieces connect

Three pieces work together. Echo Bench is the local process in the middle.

| Piece | Role |
| --- | --- |
| **Cursor** | MCP client. It starts Echo Bench or points at the HTTP endpoint, then calls tools, resources, and prompts. |
| **Echo Bench** | Mock MCP server. It handles those calls and records each one in memory. The same process also serves the log page APIs. |
| **Log page** | Browser UI. It reads status, the catalog, and the live call log over HTTP. |

Cursor talks MCP to Echo Bench. The log page talks HTTP APIs to that same process. Both views show the same calls.

```mermaid
flowchart LR
  You["You"]
  Cursor["Cursor agent"]
  Bench["Echo Bench"]
  UI["Log page<br/>in the browser"]

  You -->|"ask Cursor to call echo"| Cursor
  Cursor -->|"MCP request"| Bench
  Bench -->|"echo: hello"| Cursor
  Cursor -->|"show the reply"| You
  Bench -->|"record the call"| Bench
  UI -->|"GET /api/status, /api/catalog, /api/log"| Bench
  Bench -->|"SSE /api/events"| UI
  You -->|"open the log page"| UI
```

A successful `echo` round trip looks like this:

```mermaid
sequenceDiagram
  actor You
  participant Cursor
  participant EchoBench as Echo Bench
  participant LogPage as Log page

  You->>Cursor: Call echo with "hello"
  Cursor->>EchoBench: tools/call echo { message: "hello" }
  EchoBench->>EchoBench: Append the call to the in-memory log
  EchoBench-->>Cursor: echo: hello
  Cursor-->>You: Show the reply
  EchoBench-->>LogPage: Live event over SSE
  You->>LogPage: Open the page and inspect request / response
```

State lives in memory and resets when the process restarts. Echo Bench keeps the last 200 calls.

## Ports

| URL | What it is | When you use it |
| --- | --- | --- |
| `http://127.0.0.1:43147/mcp` | HTTP MCP endpoint | Cursor (or `npm run prove`) talks MCP here |
| `http://127.0.0.1:43147` | HTTP MCP **and** the built log page | After `npm run build`, then Cursor stdio, `npm run mcp`, or `npm start` |
| `http://127.0.0.1:43148` | Vite log page | During `npm run dev`. Vite proxies `/api` and `/mcp` to port `43147` |

Use one running copy at a time. Cursor’s stdio server, `npm run mcp`, `npm run dev`, and `npm start` all want port `43147`.

## Log page

The log page is read-only. It shows connection health, what the mock exposes, and every recorded call. You call tools from Cursor (or from `npm run prove`); this page watches.

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Echo Bench                          [Listening] [Live log] [stdio mode]  │
│ Connect Cursor, call echo, and watch the same request land here.         │
├─────────────────────────────┬────────────────────────────────────────────┤
│ Connection                  │ Live call log                    [Latest]  │
│   Server, uptime            │  ┌──────────────┐  ┌─────────────────────┐ │
│   HTTP MCP URL, call count  │  │ echo  12:04  │  │ Request             │ │
│   Last event                │  │ add   12:03  │  │ { "message": "hi" } │ │
│                             │  │ status 12:03 │  │                     │ │
│ What this mock exposes      │  └──────────────┘  │ Response            │ │
│   [Tools] [Resource] [Prompt]│                    │ echo: hi            │ │
│   echo, add, bench://status │                    └─────────────────────┘ │
│   prove-echo                │                                            │
└─────────────────────────────┴────────────────────────────────────────────┘
```

| Region | What you see |
| --- | --- |
| Header badges | **Listening** when the process answers, **Live log** when the event stream is open, and the transport mode (`stdio` or `http`) |
| Connection | Server name and version, uptime, MCP URL, call count, last event name |
| What this mock exposes | Tabs for tools, the `bench://status` resource, and the `prove-echo` prompt |
| Live call log | Newest calls on the left. Select one to inspect request, response, duration, kind, and transport |
| Empty log | “No MCP calls yet.” Ask Cursor to call `echo`; the reply should start with `echo:` |

If the process is down, the page shows **Offline** and still lists the catalog from a local fallback.

## Quick start

```bash
npm install
npm run build
```

`npm run build` typechecks the project and writes the log page into `dist/`. Cursor’s stdio process serves that built page on port `43147`. Path B (`npm run dev`) can skip the build: Vite serves the log page from source.

### Path A — Let Cursor start Echo Bench (stdio)

This is the default for this folder. Cursor launches the process over stdio. That same process also serves the log page.

```mermaid
flowchart TB
  subgraph cursor ["Cursor"]
    Agent["Agent"]
  end

  subgraph process ["Echo Bench process started by Cursor"]
    Stdio["MCP over stdio"]
    Http["HTTP :43147"]
    LogMem["In-memory call log"]
    Stdio --> LogMem
    Http --> LogMem
  end

  Browser["Browser<br/>http://127.0.0.1:43147"]

  Agent <-->|"JSON-RPC on stdin/stdout"| Stdio
  Browser -->|"log page + /api/*"| Http
```

1. Open this folder in Cursor.
2. Confirm `.cursor/mcp.json` is present. It starts Echo Bench with:

   ```json
   {
     "mcpServers": {
       "echo-bench": {
         "type": "stdio",
         "command": "npx",
         "args": ["tsx", "${workspaceFolder}/server/stdio.ts"]
       }
     }
   }
   ```

3. Enable the `echo-bench` server in Cursor MCP settings if it is off.
4. Ask Cursor: `Call the echo tool with the message "hello from Cursor".`
5. Open [http://127.0.0.1:43147](http://127.0.0.1:43147). The live log should show an `echo` call, transport `stdio`, and response `echo: hello from Cursor`.

Cursor owns this process while the MCP server is enabled. Leave `.cursor/mcp.json` as the launcher. `npm run mcp` starts the same stdio server in a terminal for a foreground run; Cursor’s stdio entry still spawns its own copy, so use one of those two launchers at a time.

### Path B — Start HTTP yourself

Use this when you want a long-running HTTP MCP server, or when you are changing the log page and want Vite hot reload.

```mermaid
flowchart TB
  subgraph cursor ["Cursor"]
    Agent["Agent"]
  end

  subgraph httpProc ["npm run dev"]
    McpHttp["HTTP MCP :43147/mcp"]
    Api["/api/* on :43147"]
    LogMem["In-memory call log"]
    McpHttp --> LogMem
    Api --> LogMem
  end

  Vite["Vite log page :43148"]
  Browser["Browser<br/>http://127.0.0.1:43148"]

  Agent -->|"POST /mcp"| McpHttp
  Browser --> Vite
  Vite -->|"proxy /api and /mcp"| Api
```

1. From the project folder:

   ```bash
   npm run dev
   ```

2. Add an HTTP server in Cursor MCP settings:

   ```json
   {
     "mcpServers": {
       "echo-bench-http": {
         "url": "http://127.0.0.1:43147/mcp"
       }
     }
   }
   ```

3. Enable `echo-bench-http`.
4. Ask Cursor to call `echo`.
5. Open the Vite log page at [http://127.0.0.1:43148](http://127.0.0.1:43148). Calls show transport `http`.

After a production-style build, one process can serve both MCP and the log page:

```bash
npm run build
npm start
```

Then MCP is at `http://127.0.0.1:43147/mcp` and the log page is at [http://127.0.0.1:43147](http://127.0.0.1:43147).

## What Echo Bench exposes

| Kind | Name | Input | Reply |
| --- | --- | --- | --- |
| Tool | `echo` | `{ "message": string }` | `echo: <message>` |
| Tool | `add` | `{ "a": number, "b": number }` | the sum, as text |
| Resource | `bench://status` | none | JSON snapshot: uptime, call counts, last event |
| Prompt | `prove-echo` | `{ "message"?: string }` | a user message that asks the model to call `echo` |

Useful Cursor prompts:

- `Call the echo tool with "pipe check".`
- `Call the add tool with 2 and 3.`
- `Read the bench://status resource.`
- `Use the prove-echo prompt.`

## Prove the pipe without Cursor

`npm run prove` is a small MCP client. It lists the catalog, calls both tools, reads the resource, and fetches the prompt.

HTTP (server already running):

```bash
npm run prove
```

Stdio (the script starts its own Echo Bench process):

```bash
npm run prove:stdio
```

On success the script prints JSON that includes `"echo": "echo: hello from prove"` and `"add": "5"`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | HTTP MCP on `43147` and the Vite log page on `43148` |
| `npm run mcp` | Stdio MCP server plus the log page on `43147` |
| `npm run build` | Typecheck, then build the log page into `dist/` |
| `npm start` | Serve HTTP MCP and the built log page on `43147` |
| `npm run prove` | Connect over HTTP and exercise the mock |
| `npm run prove:stdio` | Spawn the stdio server and exercise the mock |
| `npm run lint` | Run oxlint |

## If something looks off

| What you see | What to do |
| --- | --- |
| Log page is **Offline** | Start Echo Bench: enable it in Cursor, or run `npm run dev` / `npm run mcp` / `npm start`, then reload |
| Port `43147` is in use | Stop the other Echo Bench process. Cursor stdio, `npm run mcp`, `npm run dev`, and `npm start` all bind that port |
| `43147` shows a short HTML notice instead of the React page | Run `npm run build`, or use `npm run dev` and open port `43148` |
| Cursor has no `echo-bench` tools | Run `npm install`, then reload the MCP server. Path A runs `npx tsx` against files in this folder |
| `npm run prove` fails to connect | Start the HTTP server first (`npm run dev` or `npm start`) |
| Calls disappear after a restart | Expected. The log is in memory |

This first draft keeps tools and sample replies fixed. There is no editor for tools or sample data yet.
