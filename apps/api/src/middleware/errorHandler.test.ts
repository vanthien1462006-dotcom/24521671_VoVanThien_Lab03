import type { AddressInfo } from 'node:net'
import type { Express } from 'express'
import { MulterError } from 'multer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as z from 'zod/v4'
import { createApp } from '../app.ts'

const ORIGIN = 'http://localhost:5173'

type Closer = () => Promise<void>
const closers: Closer[] = []

async function start(registerRoutes?: (app: Express) => void) {
  const app = createApp({ clientOrigins: [ORIGIN], ...(registerRoutes ? { registerRoutes } : {}) })
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const { port } = server.address() as AddressInfo
  return `http://127.0.0.1:${port}`
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('error pipeline', () => {
  it('sends a rejected async handler to the error middleware: 500 with a generic body and no stack', async () => {
    const base = await start((app) => {
      app.get('/boom', async () => {
        await Promise.resolve()
        throw new Error('database password is hunter2')
      })
    })
    const response = await fetch(`${base}/boom`)
    const text = await response.text()
    expect(response.status).toBe(500)
    expect(JSON.parse(text)).toEqual({ error: 'Internal error' })
    expect(text).not.toContain('hunter2')
    expect(text).not.toContain('at ')
  })

  it('maps ZodError to 400', async () => {
    const base = await start((app) => {
      app.get('/zod', () => {
        z.string().parse(42)
      })
    })
    const response = await fetch(`${base}/zod`)
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Invalid request' })
  })

  it('maps MulterError to 400', async () => {
    const base = await start((app) => {
      app.get('/multer', () => {
        throw new MulterError('LIMIT_FILE_SIZE', 'avatar')
      })
    })
    const response = await fetch(`${base}/multer`)
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Invalid request' })
  })

  it('answers 400 for malformed JSON and 413 for a body over the limit', async () => {
    const base = await start((app) => {
      app.post('/echo', (req, res) => {
        res.json({ received: true, keys: Object.keys(req.body as object) })
      })
    })
    const bad = await fetch(`${base}/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{not json',
    })
    expect(bad.status).toBe(400)
    expect(await bad.json()).toEqual({ error: 'Invalid request' })

    const big = await fetch(`${base}/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'x'.repeat(64 * 1024) }),
    })
    expect(big.status).toBe(413)
  })

  it('answers unknown routes with a JSON 404', async () => {
    const base = await start()
    const response = await fetch(`${base}/nope`)
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Not found' })
  })
})

describe('CORS', () => {
  it('allows only the configured client origin', async () => {
    const base = await start()
    const allowed = await fetch(`${base}/api/health`, { headers: { origin: ORIGIN } })
    expect(allowed.headers.get('access-control-allow-origin')).toBe(ORIGIN)

    const foreign = await fetch(`${base}/api/health`, { headers: { origin: 'https://evil.example' } })
    expect(foreign.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('answers a preflight from the client origin and not from another one', async () => {
    const base = await start()
    const ok = await fetch(`${base}/api/health`, {
      method: 'OPTIONS',
      headers: { origin: ORIGIN, 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,content-type' },
    })
    expect(ok.status).toBe(204)
    expect(ok.headers.get('access-control-allow-origin')).toBe(ORIGIN)

    const bad = await fetch(`${base}/api/health`, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' },
    })
    expect(bad.headers.get('access-control-allow-origin')).toBeNull()
  })
})
