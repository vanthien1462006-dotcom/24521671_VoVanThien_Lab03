import type { AddressInfo } from 'node:net'
import { describe, expect, it } from 'vitest'
import { createApp } from './app.ts'

describe('GET /api/health', () => {
  it('answers 200 with { status: "ok" } and needs no database', async () => {
    const server = createApp().listen(0, '127.0.0.1')
    await new Promise<void>((resolve) => server.once('listening', () => resolve()))
    try {
      const { port } = server.address() as AddressInfo
      const response = await fetch(`http://127.0.0.1:${port}/api/health`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ status: 'ok' })
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  })
})

describe('CORS allowlist', () => {
  const ORIGINS = ['https://lab6.example.com', 'http://localhost:5173']

  async function withServer(run: (base: string) => Promise<void>) {
    const server = createApp({ clientOrigins: ORIGINS }).listen(0, '127.0.0.1')
    await new Promise<void>((resolve) => server.once('listening', () => resolve()))
    try {
      const { port } = server.address() as AddressInfo
      await run(`http://127.0.0.1:${port}`)
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  }

  it.each(ORIGINS)('echoes the listed origin %s and never a wildcard', async (origin) => {
    await withServer(async (base) => {
      const response = await fetch(`${base}/api/health`, { headers: { Origin: origin } })
      expect(response.headers.get('access-control-allow-origin')).toBe(origin)
      expect(response.headers.get('vary')).toMatch(/Origin/i)
    })
  })

  it('answers a preflight from a listed origin', async () => {
    await withServer(async (base) => {
      const response = await fetch(`${base}/api/health`, {
        method: 'OPTIONS',
        headers: { Origin: ORIGINS[0] ?? '', 'Access-Control-Request-Method': 'POST' },
      })
      expect(response.status).toBe(204)
      expect(response.headers.get('access-control-allow-origin')).toBe(ORIGINS[0])
    })
  })

  it.each(['https://evil.example.com', 'https://lab6.example.com.evil.example', 'null', 'http://localhost:5174'])(
    'sends no CORS header to the unlisted origin %s',
    async (origin) => {
      await withServer(async (base) => {
        const response = await fetch(`${base}/api/health`, { headers: { Origin: origin } })
        expect(response.headers.get('access-control-allow-origin')).toBeNull()
      })
    },
  )

  it('sends no CORS header when the request has no Origin, and still answers', async () => {
    await withServer(async (base) => {
      const response = await fetch(`${base}/api/health`)
      expect(response.status).toBe(200)
      expect(response.headers.get('access-control-allow-origin')).toBeNull()
    })
  })
})
