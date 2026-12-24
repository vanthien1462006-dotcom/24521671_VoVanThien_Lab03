import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { describe, expect, it, vi } from 'vitest'
import type { AuditBrowser } from '@uits3t/mcp-dev-agent'
import type { ExecFileFn } from './lib/prChanges.ts'
import { DEVTOOLS_TOOLS } from './lib/webVitals.ts'
import type { DevtoolsClient } from './lib/webVitals.ts'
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
    expect(tools.map((tool) => tool.name).sort()).toEqual(['audit_preview_route', 'get_pr_changes', 'get_web_vitals'])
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

  it('audit_preview_route reuses the dev agent audit: violations are isError with structured detail (D12)', async () => {
    const close = vi.fn(() => Promise.resolve())
    let current = ''
    const browser: AuditBrowser = {
      newPage: () =>
        Promise.resolve({
          goto: (url: string) => {
            current = url
            return Promise.resolve(null)
          },
          url: () => current,
          locator: () => ({ ariaSnapshot: () => Promise.resolve('- heading "Feed" [level=1]\n- button') }),
        }),
      close,
    }
    const client = await connect({ launchBrowser: () => Promise.resolve(browser), allowedOrigins: '' })
    const result = await client.callTool({ name: 'audit_preview_route', arguments: { url: 'http://127.0.0.1:4173/' } })
    expect(result.isError).toBe(true)
    expect(result.structuredContent).toMatchObject({ url: 'http://127.0.0.1:4173/', violationCount: 1 })
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('audit_preview_route refuses a URL outside the policy', async () => {
    const launchBrowser = vi.fn(() => Promise.reject(new Error('must not start')))
    const client = await connect({ launchBrowser, allowedOrigins: '' })
    const result = await client.callTool({ name: 'audit_preview_route', arguments: { url: 'https://evil.example/' } })
    expect(result.isError).toBe(true)
    expect(launchBrowser).not.toHaveBeenCalled()
  })

  it('get_web_vitals returns LCP, CLS and a null INP with its reason, and closes DevTools', async () => {
    const close = vi.fn(() => Promise.resolve())
    const devtools: DevtoolsClient = {
      callTool: (name) =>
        Promise.resolve({
          isError: false,
          text:
            name === DEVTOOLS_TOOLS.newPage
              ? '## Pages\n2: Feed (http://127.0.0.1:4173/) [selected]'
              : 'Metrics (lab / observed):\n  - LCP: 300 ms\n  - CLS: 0.02\nMetrics (field / real users): n/a',
        }),
      close,
    }
    const client = await connect({ connectDevtools: () => Promise.resolve(devtools), allowedOrigins: '' })
    const result = await client.callTool({ name: 'get_web_vitals', arguments: { url: 'http://127.0.0.1:4173/' } })
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toEqual({
      url: 'http://127.0.0.1:4173/',
      lcpMs: 300,
      cls: 0.02,
      inpMs: null,
      inpReason: 'The trace has no interaction, so INP was not measured.',
    })
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('get_web_vitals answers isError when DevTools cannot start', async () => {
    const client = await connect({ connectDevtools: () => Promise.reject(new Error('ENOENT')), allowedOrigins: '' })
    const result = await client.callTool({ name: 'get_web_vitals', arguments: { url: 'http://127.0.0.1:4173/' } })
    expect(result.isError).toBe(true)
  })
})
