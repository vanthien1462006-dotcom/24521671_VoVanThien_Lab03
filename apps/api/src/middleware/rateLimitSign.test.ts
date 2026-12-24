import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import type { Limiter } from '../lib/rateLimit.ts'
import { createVerifyFirebaseToken } from './verifyFirebaseToken.ts'
import { createRateLimitSign } from './rateLimitSign.ts'

const closers: Array<() => Promise<void>> = []

async function start(limiter: Limiter) {
  const verify = createVerifyFirebaseToken((token) =>
    token === 'good' ? Promise.resolve({ uid: 'uid-1', name: 'One' }) : Promise.reject(new Error('bad')),
  )
  const handler = vi.fn((_req: unknown, res: { json: (body: unknown) => void }) => res.json({ ok: true }))
  const app = createApp({
    registerRoutes: (instance) => instance.post('/sign', verify, createRateLimitSign({ limiter }), handler),
  })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/sign`, handler }
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('createRateLimitSign', () => {
  it('keys the limit by the verified uid and passes an allowed request on', async () => {
    const consume = vi.fn<Limiter['consume']>(() => Promise.resolve({ allowed: true, count: 1, retryAfterSeconds: 0 }))
    const { url, handler } = await start({ consume })
    const response = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer good' } })
    expect(response.status).toBe(200)
    expect(consume).toHaveBeenCalledWith('uid-1')
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('answers 429 with Retry-After over the limit and never reaches the route', async () => {
    const consume = vi.fn<Limiter['consume']>(() => Promise.resolve({ allowed: false, count: 11, retryAfterSeconds: 42 }))
    const { url, handler } = await start({ consume })
    const response = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer good' } })
    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe('42')
    expect(await response.json()).toEqual({ error: 'Too many requests' })
    expect(handler).not.toHaveBeenCalled()
  })

  it('never counts a request without a verified token', async () => {
    const consume = vi.fn<Limiter['consume']>()
    const { url } = await start({ consume })
    expect((await fetch(url, { method: 'POST' })).status).toBe(401)
    expect(consume).not.toHaveBeenCalled()
  })

  it('lets the request through and logs only the error type when the limiter store fails', async () => {
    const consume = vi.fn<Limiter['consume']>(() => Promise.reject(new Error('redis://user:secret@host down')))
    const { url, handler } = await start({ consume })
    const response = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer good' } })
    expect(response.status).toBe(200)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('secret')
  })
})
