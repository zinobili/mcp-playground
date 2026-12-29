# Echo Bench

Echo Bench is a local mock MCP server you can connect to from Cursor, plus a read-only browser page that shows connection status, the tools it exposes, and a live log of calls.

This first draft is a pipe check. The useful first call is `echo`: send a message, get `echo: …` back.

## What it exposes

- Tools: `echo`, `add`
- Resource: `bench://status`
- Prompt: `prove-echo`

State lives in memory and resets when the process restarts. There is no editor for tools or sample data yet.

## Run it locally

You need Node.js 20 or later.

```bash
npm install
npm run build
```

### Connect from Cursor

1. Open this folder in Cursor.
2. The project already includes `.cursor/mcp.json`, which starts Echo Bench over stdio.
3. Enable the `echo-bench` server in Cursor MCP settings if it is not already on.
4. Ask Cursor to call the `echo` tool with a short message.
5. Open [http://127.0.0.1:43147](http://127.0.0.1:43147) to watch the call log.

Cursor starts the stdio process. That same process also serves the log page on port `43147` after `npm run build`.

If you would rather start the server yourself:

```bash
npm run dev
```

Then add this HTTP server in Cursor:

```json
{
  "mcpServers": {
    "echo-bench-http": {
      "url": "http://127.0.0.1:43147/mcp"
    }
  }
}
```

In that mode the log page is at [http://127.0.0.1:43148](http://127.0.0.1:43148).

## Prove the pipe without Cursor

With the HTTP server running:

```bash
npm run prove
```

To spawn the stdio server and call it:

```bash
npm run prove:stdio
```

## Scripts

- `npm run dev` — HTTP MCP server and the Vite log page
- `npm run mcp` — stdio MCP server plus the log page
- `npm run build` — typecheck and build the log page
- `npm start` — serve the built log page and HTTP MCP
- `npm run prove` — connect over HTTP and call the mock
