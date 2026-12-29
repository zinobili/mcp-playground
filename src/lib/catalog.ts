import type { Catalog } from '@/lib/api'

export const fallbackCatalog: Catalog = {
  tools: [
    {
      name: 'echo',
      title: 'Echo',
      description: 'Returns the same message you send. Use this to prove the MCP pipe works.',
      input: '{ "message": string }',
    },
    {
      name: 'add',
      title: 'Add',
      description: 'Adds two numbers and returns the sum. A second canned tool for the tour.',
      input: '{ "a": number, "b": number }',
    },
  ],
  resources: [
    {
      name: 'status',
      uri: 'bench://status',
      title: 'Bench status',
      description: 'Read-only snapshot of this mock server: uptime, call counts, and the last event.',
      mimeType: 'application/json',
    },
  ],
  prompts: [
    {
      name: 'prove-echo',
      title: 'Prove echo',
      description: 'A prompt that asks the model to call the echo tool and report the reply.',
      arguments: '{ "message"?: string }',
    },
  ],
}
