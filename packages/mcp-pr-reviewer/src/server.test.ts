import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { describe, expect, it, vi } from 'vitest'
import type { ExecFileFn } from './lib/prChanges.ts'
import { createPrReviewerServer } from './server.ts'
import type { PrReviewerServerOptions } from './server.ts'

const BASE = 'a'.repeat(40)
const HEAD = 'b'.repeat(40)

async function connect(options: Partial<PrReviewerServerOptions> = {}): Promise<Client> {
  const handler = createMcpHandler(() => createPrReviewerServer({ cwd: '/repo', ...options }))
  const transport = new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  })
  const client = new Client({ name: 'test-harness', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } })
  await client.connect(transport)
  return client
}

function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
  const content = result.content as Array<{ type: string; text?: string }>
  return content.map((block) => block.text ?? '').join('\n')
}

function gitFake(): ReturnType<typeof vi.fn<ExecFileFn>> {
  return vi.fn<ExecFileFn>((_file, args) =>
    Promise.resolve({ stdout: args.includes('--numstat') ? '4\t1\tsrc/a.ts\0' : 'M\0src/a.ts\0' }),
  )
}

describe('createPrReviewerServer', () => {
  it('lists read-only tools only', async () => {
    const client = await connect({ execFile: gitFake() })
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name)).toContain('get_pr_changes')
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true)
    }
  })

  it('get_pr_changes returns structured changes that match the output schema', async () => {
    const execFile = gitFake()
    const client = await connect({ execFile })
    const result = await client.callTool({ name: 'get_pr_changes', arguments: { baseSha: BASE, headSha: HEAD } })
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toEqual({
      baseSha: BASE,
      headSha: HEAD,
      fileCount: 1,
      totalAdditions: 4,
      totalDeletions: 1,
      truncated: false,
      files: [{ status: 'modified', path: 'src/a.ts', additions: 4, deletions: 1 }],
    })
    expect(textOf(result)).toMatch(/1 file changed/)
    expect(execFile.mock.calls[0]?.[2].cwd).toBe('/repo')
  })

  it('get_pr_changes answers isError for a bad SHA and never runs git', async () => {
    const execFile = gitFake()
    const client = await connect({ execFile })
    const result = await client.callTool({ name: 'get_pr_changes', arguments: { baseSha: 'main', headSha: HEAD } })
    expect(result.isError).toBe(true)
    expect(execFile).not.toHaveBeenCalled()
  })

  it('get_pr_changes answers isError with advice when git fails', async () => {
    const execFile = vi.fn<ExecFileFn>(() => Promise.reject(new Error('fatal: bad object')))
    const client = await connect({ execFile })
    const result = await client.callTool({ name: 'get_pr_changes', arguments: { baseSha: BASE, headSha: HEAD } })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toMatch(/fetch-depth: 0/)
  })
})
