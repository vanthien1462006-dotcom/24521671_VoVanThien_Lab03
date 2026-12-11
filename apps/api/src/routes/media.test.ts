import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import { SignResponseSchema } from '../lib/mediaSchemas.ts'
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.ts'
import { createMediaRouter } from './media.ts'

const SECRET = 'super-secret-value-DO-NOT-LEAK'
const signing = { cloudName: 'sample-cloud', apiKey: 'sample-key', apiSecret: SECRET, uploadFolder: 'evidence-feed' }

const closers: Array<() => Promise<void>> = []

async function start() {
  const verify = createVerifyFirebaseToken((token) =>
    token === 'good-token' ? Promise.resolve({ uid: 'uid-1', name: 'sample_user' }) : Promise.reject(new Error('bad')),
  )
  const app = createApp({
    registerRoutes: (instance) => {
      instance.use(createMediaRouter({ verifyToken: verify, signing }))
    },
  })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const { port } = server.address() as AddressInfo
  return `http://127.0.0.1:${port}/api/v2/media/sign`
}

function post(url: string, body: unknown, token: string | undefined = 'good-token', contentType = 'application/json') {
  return fetch(url, {
    method: 'POST',
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': contentType },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('POST /api/v2/media/sign', () => {
  it('answers 401 before validating anything', async () => {
    const url = await start()
    const validBody = { mimeType: 'image/png', size: 1000 }
    expect((await post(url, validBody, '')).status).toBe(401)
    expect((await post(url, validBody, 'wrong')).status).toBe(401)
    // An invalid body without a token is still 401, not 400.
    expect((await post(url, { nonsense: true }, '')).status).toBe(401)
  })

  it('answers 400 for each kind of invalid input', async () => {
    const url = await start()
    const invalid: unknown[] = [
      {},
      { mimeType: 'image/png' },
      { size: 100 },
      { mimeType: 'image/gif', size: 100 },
      { mimeType: 'image/png', size: 0 },
      { mimeType: 'image/png', size: 5242881 },
      { mimeType: 'image/png', size: 10.5 },
      { mimeType: 'image/png', size: '100' },
      { mimeType: 'image/png', size: 100, folder: 'other' },
      [],
      'not json at all {',
    ]
    for (const body of invalid) {
      const response = await post(url, body)
      expect(response.status, JSON.stringify(body)).toBe(400)
    }
  })

  it('answers 400 when no body is sent', async () => {
    const url = await start()
    const response = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer good-token' } })
    expect(response.status).toBe(400)
  })

  it('answers 200 with the signed fields and a one-hour expiry', async () => {
    const url = await start()
    const response = await post(url, { mimeType: 'image/jpeg', size: 5242880 })
    expect(response.status).toBe(200)
    const body: unknown = await response.json()
    const parsed = SignResponseSchema.parse(body)
    expect(parsed.cloudName).toBe('sample-cloud')
    expect(parsed.apiKey).toBe('sample-key')
    expect(parsed.folder).toBe('evidence-feed')
    expect(parsed.expiresAt - parsed.timestamp).toBe(3600)
    expect(parsed.uploadUrl).toBe('https://api.cloudinary.com/v1_1/sample-cloud/image/upload')
  })

  it('never contains the API secret in any response, success or failure', async () => {
    const url = await start()
    const responses = [
      await post(url, { mimeType: 'image/png', size: 100 }),
      await post(url, { mimeType: 'image/png', size: 0 }),
      await post(url, { mimeType: 'image/png', size: 100 }, ''),
    ]
    for (const response of responses) {
      expect(await response.text()).not.toContain(SECRET)
    }
  })
})
