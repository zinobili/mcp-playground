export {}

process.env.MCP_SERVE_UI = '0'
process.env.MCP_UI_URL ??= 'http://127.0.0.1:43148'

await import('./index')
