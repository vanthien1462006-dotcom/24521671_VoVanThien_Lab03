import type { AddressInfo } from 'node:net'
import { describe, expect, it } from 'vitest'
import { createApp } from '../app.ts'
import { SECURITY_HEADERS } from './securityHeaders.ts'

const EXPECTED = {
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
}

async function withApp(run: (base: string) => Promise<void>): Promise<void> {
  const app = createApp({
    registerRoutes(instance) {
      instance.get('/unauthorized', (_req, res) => {
        res.status(401).json({ error: 'Unauthorized' })
      })
      instance.get('/boom', () => {
        throw new Error('planted failure')
      })
    },
  })
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  try {
    await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

function expectHeaders(response: Response): void {
  for (const [name, value] of Object.entries(EXPECTED)) {
    expect(response.headers.get(name), name).toBe(value)
  }
}

describe('securityHeaders', () => {
  it('lists exactly the five headers of the contract', () => {
    expect(Object.fromEntries(Object.entries(SECURITY_HEADERS).map(([name, value]) => [name.toLowerCase(), value]))).toEqual(EXPECTED)
  })

  it('sets every header on 200, 400, 401, 404 and 500 responses', async () => {
    await withApp(async (base) => {
      const ok = await fetch(`${base}/api/health`)
      expect(ok.status).toBe(200)
      expectHeaders(ok)

      const bad = await fetch(`${base}/api/health`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json' })
      expect(bad.status).toBe(400)
      expectHeaders(bad)

      const unauthorized = await fetch(`${base}/unauthorized`)
      expect(unauthorized.status).toBe(401)
      expectHeaders(unauthorized)

      const missing = await fetch(`${base}/nowhere`)
      expect(missing.status).toBe(404)
      expectHeaders(missing)

      const failed = await fetch(`${base}/boom`)
      expect(failed.status).toBe(500)
      expectHeaders(failed)
    })
  })
})
