import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'
import { createVerifyFirebaseToken } from './middleware/verifyFirebaseToken.ts'
import { postSchema } from './models/Post.ts'
import { createAvatarRouter } from './routes/avatar.ts'
import { createMediaRouter } from './routes/media.ts'
import { createPostsRouter } from './routes/posts.ts'
import type { PostsRepository } from './routes/posts.ts'

// Homework 1 acceptance (slide 19): every mutation is behind the Firebase guard, the
// signing route enforces the 5 MB and MIME rules, and no secret leaves the server.

const SECRET = 'hw1-acceptance-secret-DO-NOT-LEAK'
const CLOUD = 'sample-cloud'
const signing = { cloudName: CLOUD, apiKey: 'public-key', apiSecret: SECRET, uploadFolder: 'evidence-feed' }
const MB = 1024 * 1024

const closers: Array<() => Promise<void>> = []

async function start() {
  const verifier = vi.fn((token: string) =>
    token === 'good-token' ? Promise.resolve({ uid: 'uid-1', name: 'sample_user' }) : Promise.reject(new Error('bad')),
  )
  const verifyToken = createVerifyFirebaseToken(verifier)
  const repository: PostsRepository = {
    create: vi.fn(() => Promise.reject(new Error('create must not run'))),
    listNewest: vi.fn(() => Promise.resolve([])),
    findByClientRequestId: vi.fn(() => Promise.resolve(null)),
  }
  const uploadAvatar = vi.fn(() => Promise.reject(new Error('upload must not run')))
  const fetchMedia = vi.fn(() => Promise.reject(new Error('fetch must not run')))
  const app = createApp({
    registerRoutes: (instance) => {
      instance.use(createMediaRouter({ verifyToken, signing }))
      instance.use(createAvatarRouter({ verifyToken, uploadAvatar }))
      instance.use(createPostsRouter({ verifyToken, cloudName: CLOUD, repository, fetchMedia }))
    },
  })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const { port } = server.address() as AddressInfo
  return { base: `http://127.0.0.1:${port}`, repository, uploadAvatar }
}

function authHeader(token: string | undefined): Record<string, string> {
  return token === undefined ? {} : { authorization: `Bearer ${token}` }
}

function postJson(url: string, body: unknown, token?: string) {
  return fetch(url, {
    method: 'POST',
    headers: { ...authHeader(token), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function postAvatar(url: string, token?: string) {
  const form = new FormData()
  form.append('avatar', new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' }), 'a.jpg')
  return fetch(url, { method: 'POST', headers: authHeader(token), body: form })
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('HW1 acceptance: authorization', () => {
  it.each([undefined, 'wrong-token'])('rejects every mutating route with 401 and does no work (token: %s)', async (token) => {
    const { base, repository, uploadAvatar } = await start()
    const sign = await postJson(`${base}/api/v2/media/sign`, { mimeType: 'image/png', size: 1000 }, token)
    const create = await postJson(
      `${base}/api/v2/posts`,
      { caption: 'A caption', mediaUrl: `https://res.cloudinary.com/${CLOUD}/image/upload/a.png` },
      token,
    )
    const avatar = await postAvatar(`${base}/api/v2/users/me/avatar`, token)

    expect([sign.status, create.status, avatar.status]).toEqual([401, 401, 401])
    expect(JSON.stringify(await sign.json())).not.toContain('signature')
    expect(repository.create).not.toHaveBeenCalled()
    expect(uploadAvatar).not.toHaveBeenCalled()
  })

  it('keeps the feed read public', async () => {
    const { base } = await start()
    const response = await fetch(`${base}/api/v2/posts`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([])
  })
})

describe('HW1 acceptance: signing rules', () => {
  it('answers 400 for an oversized file and for a MIME type outside the three images', async () => {
    const { base } = await start()
    const url = `${base}/api/v2/media/sign`
    expect((await postJson(url, { mimeType: 'image/png', size: 6 * MB }, 'good-token')).status).toBe(400)
    expect((await postJson(url, { mimeType: 'image/png', size: 5 * MB + 1 }, 'good-token')).status).toBe(400)
    expect((await postJson(url, { mimeType: 'image/gif', size: 1000 }, 'good-token')).status).toBe(400)
    expect((await postJson(url, { mimeType: 'application/x-msdownload', size: 1000 }, 'good-token')).status).toBe(400)
  })

  it('signs a valid request without the API secret anywhere in the response', async () => {
    const { base } = await start()
    const response = await postJson(`${base}/api/v2/media/sign`, { mimeType: 'image/webp', size: 5 * MB }, 'good-token')
    expect(response.status).toBe(200)
    const text = await response.text()
    expect(text).not.toContain(SECRET)
    expect(Object.keys(JSON.parse(text) as Record<string, unknown>).sort()).toEqual(
      ['apiKey', 'cloudName', 'expiresAt', 'folder', 'signature', 'timestamp', 'uploadUrl'].sort(),
    )
  })
})

describe('HW1 acceptance: post schema', () => {
  it('has timestamps and the newest-first createdAt index', () => {
    expect(postSchema.get('timestamps')).toBe(true)
    expect(postSchema.indexes()).toContainEqual([{ createdAt: -1 }, expect.anything()])
    expect(Object.keys(postSchema.paths)).toEqual(expect.arrayContaining(['createdAt', 'updatedAt']))
  })
})
