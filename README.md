# Echo Bench

Echo Bench is a mock MCP server you can connect to from Cursor, plus a read-only browser page that shows connection status, the tools it exposes, and a live log of calls.

The useful first call is `echo`: send a message, get `echo: …` back.

## What it exposes

- Tools: `echo`, `add`
- Resource: `bench://status`
- Prompt: `prove-echo`

The published app keeps the call log in its database. A local stdio process still keeps its own in-memory log.

## Run it locally

You need Node.js 20 or later.

```bash
npm install
npm run dev
```

The log page and HTTP MCP endpoint are both on [http://127.0.0.1:43147](http://127.0.0.1:43147). Point Cursor at `http://127.0.0.1:43147/mcp`.

### Connect from Cursor over stdio

1. Open this folder in Cursor.
2. The project already includes `.cursor/mcp.json`, which starts Echo Bench over stdio.
3. Enable the `echo-bench` server in Cursor MCP settings if it is not already on.
4. Ask Cursor to call the `echo` tool with a short message.

## Published app

The hosted log page talks to `/api/status` and `/mcp` on the same app. Cursor and other MCP clients can call the published `/mcp` URL only when the app is public, because those clients cannot sign in to Grok Build.

## Prove the pipe without Cursor

With `npm run dev` running:

```bash
npm run prove
```

To spawn the stdio server and call it:

```bash
npm run prove:stdio
```

## Scripts

- `npm run dev` — Next.js log page, API, and HTTP MCP
- `npm run mcp` — stdio MCP server plus a local log page
- `npm run build` — build the app
- `npm start` — serve the production build
- `npm run prove` — connect over HTTP and call the mock
