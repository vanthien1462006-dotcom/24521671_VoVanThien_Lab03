import { createServer } from 'node:http'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { expect, test } from '@playwright/test'
import { createDevAgentServer } from '../../packages/mcp-dev-agent/src/server.ts'

// A tiny local site: one page with planted defects, one clean page. Nothing leaves 127.0.0.1.
const PAGES: Record<string, string> = {
  '/broken': `<!doctype html><html lang="en"><head><title>Broken</title></head><body><main>
<h1>Feed</h1><h3>Skipped level</h3><button></button><a href="/clean"></a></main></body></html>`,
  '/clean': `<!doctype html><html lang="en"><head><title>Clean</title></head><body><main>
<h1>Feed</h1><h2>Stories</h2><button type="button">Like</button><a href="/broken">Other page</a></main></body></html>`,
}

let site: Server
let origin: string
let client: Client
let handler: ReturnType<typeof createMcpHandler>

test.beforeAll(async () => {
  site = createServer((req, res) => {
    const page = PAGES[req.url ?? '']
    res.writeHead(page ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' })
    res.end(page ?? 'Not found')
  })
  await new Promise<void>((resolve) => site.listen(0, '127.0.0.1', () => resolve()))
  origin = `http://127.0.0.1:${(site.address() as AddressInfo).port}`

  // The real tool with its default launcher: headless Chromium from the installed Playwright.
  // The MCP transport is in memory; its URL is never dialled.
  handler = createMcpHandler(() => createDevAgentServer({ rootDir: tmpdir(), allowedOrigins: '' }))
  const transport = new StreamableHTTPClientTransport(new URL('http://127.0.0.1/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  })
  client = new Client({ name: 'audit-route-e2e', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } })
  await client.connect(transport)
})

test.afterAll(async () => {
  await client.close()
  await handler.close()
  await new Promise<void>((resolve) => site.close(() => resolve()))
})

test('audit_wcag_route finds the planted defects on a real page', async () => {
  const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: `${origin}/broken`, timeoutMs: 10000 } })
  expect(result.isError).toBe(true)
  const output = result.structuredContent as { violationCount: number; violations: Array<{ rule: string }> }
  expect(output.violations.map((violation) => violation.rule).sort()).toEqual(['button-without-name', 'heading-level-skip', 'link-without-name'])
  expect(output.violationCount).toBe(3)
})

test('audit_wcag_route reports zero violations on a clean page', async () => {
  const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: `${origin}/clean` } })
  expect(result.isError).toBeFalsy()
  expect(result.structuredContent).toEqual({ url: `${origin}/clean`, violationCount: 0, violations: [] })
})
