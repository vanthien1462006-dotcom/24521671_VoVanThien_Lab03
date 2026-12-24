import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.ts'
import { createPostsRouter } from './posts.ts'
import type { NewPost, PostRecord, PostsRepository } from './posts.ts'
import type { FetchLike } from '../lib/readHeadBytes.ts'

const CLOUD = 'sample-cloud'
const MEDIA_URL = 'https://res.cloudinary.com/sample-cloud/image/upload/v1/evidence-feed/a.jpg'

class FakeObjectId {
  readonly hex: string

  constructor(hex: string) {
    this.hex = hex
  }

  toString(): string {
    return this.hex
  }
}

function record(index: number): PostRecord {
  const at = new Date(Date.UTC(2026, 11, 1, 0, index))
  return {
    _id: new FakeObjectId(`id-${index}`),
    authorUid: `uid-${index}`,
    username: `user_${index}`,
    caption: `caption ${index}`,
    mediaUrl: MEDIA_URL,
    createdAt: at,
    updatedAt: at,
  }
}

function createFakeRepository(initial: PostRecord[] = []) {
  const stored: PostRecord[] = []
  const create = vi.fn<PostsRepository['create']>((input: NewPost) => {
    const created = { ...record(99 + stored.length), ...input }
    stored.push(created)
    return Promise.resolve(created)
  })
  const listNewest = vi.fn<PostsRepository['listNewest']>(() => Promise.resolve(initial))
  const findByClientRequestId = vi.fn<PostsRepository['findByClientRequestId']>((id: string) =>
    Promise.resolve(stored.find((item) => item.clientRequestId === id) ?? null),
  )
  const repository: PostsRepository = { create, listNewest, findByClientRequestId }
  return { repository, create, listNewest, findByClientRequestId, stored }
}

const REQUEST_ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

const JPEG_HEAD = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01]
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]
const WEBP_HEAD = [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20]
// A Windows executable: 'MZ' followed by the DOS header.
const MZ_HEAD = [0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0xff, 0xff, 0x00, 0x00]

/** A fake fetch that serves the given leading bytes followed by a long tail. */
function bytesFetch(head: number[]) {
  return vi.fn<FetchLike>(() => {
    const body = new Uint8Array(1024)
    body.set(head)
    return Promise.resolve(new Response(body, { status: 200 }))
  })
}

const closers: Array<() => Promise<void>> = []

async function start(repository: PostsRepository, fetchMedia: FetchLike = bytesFetch(JPEG_HEAD)) {
  const verify = createVerifyFirebaseToken((token) => {
    if (token === 'good-token') {
      return Promise.resolve({ uid: 'uid-token', name: 'token_user' })
    }
    if (token === 'nameless-token') {
      return Promise.resolve({ uid: 'uid-nameless' })
    }
    return Promise.reject(new Error('bad'))
  })
  const app = createApp({
    registerRoutes: (instance) => {
      instance.use(createPostsRouter({ verifyToken: verify, cloudName: CLOUD, repository, fetchMedia }))
    },
  })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const { port } = server.address() as AddressInfo
  return `http://127.0.0.1:${port}/api/v2/posts`
}

function post(url: string, body: unknown, token: string | undefined = 'good-token') {
  return fetch(url, {
    method: 'POST',
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('POST /api/v2/posts', () => {
  it('answers 401 without a valid token and never touches the repository', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository)
    expect((await post(url, { caption: 'hi', mediaUrl: MEDIA_URL }, '')).status).toBe(401)
    expect((await post(url, { caption: 'hi', mediaUrl: MEDIA_URL }, 'wrong')).status).toBe(401)
    expect((await post(url, { nonsense: 1 }, '')).status).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })

  it('answers 400 for an invalid caption or media URL and never writes', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository)
    const invalid: unknown[] = [
      {},
      { caption: '', mediaUrl: MEDIA_URL },
      { caption: 'a'.repeat(501), mediaUrl: MEDIA_URL },
      { caption: 'hi' },
      { caption: 'hi', mediaUrl: 'http://res.cloudinary.com/sample-cloud/a.jpg' },
      { caption: 'hi', mediaUrl: 'https://evil.example/sample-cloud/a.jpg' },
      { caption: 'hi', mediaUrl: 'https://res.cloudinary.com/other-cloud/a.jpg' },
    ]
    for (const body of invalid) {
      expect((await post(url, body)).status, JSON.stringify(body)).toBe(400)
    }
    expect(create).not.toHaveBeenCalled()
  })

  it('rejects a body that tries to set authorUid or username, and writes nothing', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository)
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL, authorUid: 'victim', username: 'spoof' })
    expect(response.status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it('answers 201 and stores exactly the named fields, with identity from the token', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository)
    const response = await post(url, { caption: '  A caption  ', mediaUrl: MEDIA_URL })
    expect(response.status).toBe(201)
    expect(create).toHaveBeenCalledTimes(1)
    expect(create).toHaveBeenCalledWith({
      authorUid: 'uid-token',
      username: 'token_user',
      caption: 'A caption',
      mediaUrl: MEDIA_URL,
    })
    const body = (await response.json()) as Record<string, unknown>
    expect(body).toMatchObject({
      _id: 'id-99',
      authorUid: 'uid-token',
      username: 'token_user',
      caption: 'A caption',
      mediaUrl: MEDIA_URL,
    })
    expect(typeof body.createdAt).toBe('string')
    expect(Object.keys(body).sort()).toEqual(
      ['_id', 'authorUid', 'caption', 'createdAt', 'mediaUrl', 'moderatorVerified', 'updatedAt', 'username'],
    )
  })

  it('answers 400 when the token carries no display name', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository)
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL }, 'nameless-token')
    expect(response.status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it('answers 500 with a generic body when the repository fails', async () => {
    const { repository, create } = createFakeRepository()
    create.mockRejectedValueOnce(new Error('mongo password hunter2'))
    const url = await start(repository)
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL })
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain('hunter2')
  })
})

describe('POST /api/v2/posts magic-byte sniff (D34, D42)', () => {
  it.each([
    ['JPEG', JPEG_HEAD],
    ['PNG', PNG_HEAD],
    ['WebP', WEBP_HEAD],
  ])('accepts a %s file and fetches only the posted Cloudinary URL', async (_label, head) => {
    const { repository, create } = createFakeRepository()
    const fetchMedia = bytesFetch(head)
    const url = await start(repository, fetchMedia)
    expect((await post(url, { caption: 'hi', mediaUrl: MEDIA_URL })).status).toBe(201)
    expect(fetchMedia).toHaveBeenCalledTimes(1)
    expect(fetchMedia.mock.calls[0]?.[0]).toBe(MEDIA_URL)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['MZ executable', MZ_HEAD],
    ['HTML', [...Buffer.from('<!doctype html><h')]],
    ['empty', []],
  ])('answers 400 for %s bytes and never writes', async (_label, head) => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository, bytesFetch(head))
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Media is not a JPEG, PNG or WebP image' })
    expect(create).not.toHaveBeenCalled()
  })

  it('answers 502 when the bytes cannot be read, and never writes', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(
      repository,
      vi.fn<FetchLike>(() => Promise.resolve(new Response('gone', { status: 404 }))),
    )
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL })
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: 'Media could not be checked' })
    expect(create).not.toHaveBeenCalled()
  })

  it('never fetches when the body or the token is invalid', async () => {
    const { repository } = createFakeRepository()
    const fetchMedia = bytesFetch(JPEG_HEAD)
    const url = await start(repository, fetchMedia)
    await post(url, { caption: 'hi', mediaUrl: 'https://evil.example/sample-cloud/a.jpg' })
    await post(url, { caption: 'hi', mediaUrl: MEDIA_URL }, 'wrong')
    await post(url, { caption: 'hi', mediaUrl: MEDIA_URL }, 'nameless-token')
    expect(fetchMedia).not.toHaveBeenCalled()
  })
})

describe('POST /api/v2/posts with clientRequestId', () => {
  it('answers 201 first, then 200 with the same document, and inserts once', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository)
    const body = { caption: 'hi', mediaUrl: MEDIA_URL, clientRequestId: REQUEST_ID }
    const first = await post(url, body)
    expect(first.status).toBe(201)
    const firstBody = (await first.json()) as Record<string, unknown>
    expect(firstBody.clientRequestId).toBe(REQUEST_ID)
    expect(create).toHaveBeenCalledWith({
      authorUid: 'uid-token',
      username: 'token_user',
      caption: 'hi',
      mediaUrl: MEDIA_URL,
      clientRequestId: REQUEST_ID,
    })
    const second = await post(url, body)
    expect(second.status).toBe(200)
    expect(await second.json()).toEqual(firstBody)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('answers 200 with the stored document when the insert loses a duplicate-key race', async () => {
    const { repository, create, findByClientRequestId } = createFakeRepository()
    const winner = { ...record(7), authorUid: 'uid-token', username: 'token_user', clientRequestId: REQUEST_ID }
    findByClientRequestId.mockResolvedValueOnce(null).mockResolvedValueOnce(winner)
    create.mockRejectedValueOnce(Object.assign(new Error('E11000 duplicate key'), { code: 11000 }))
    const url = await start(repository)
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL, clientRequestId: REQUEST_ID })
    expect(response.status).toBe(200)
    expect(((await response.json()) as { _id: string })._id).toBe('id-7')
  })

  it('answers 409 when another user already used the clientRequestId', async () => {
    const { repository, create, stored } = createFakeRepository()
    stored.push({ ...record(5), authorUid: 'uid-other', clientRequestId: REQUEST_ID })
    const url = await start(repository)
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL, clientRequestId: REQUEST_ID })
    expect(response.status).toBe(409)
    expect(await response.text()).not.toContain('uid-other')
    expect(create).not.toHaveBeenCalled()
  })

  it('answers 400 for a clientRequestId that is not a UUID', async () => {
    const { repository, create } = createFakeRepository()
    const url = await start(repository)
    const response = await post(url, { caption: 'hi', mediaUrl: MEDIA_URL, clientRequestId: 'twice' })
    expect(response.status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it('creates a new post each time when no clientRequestId is sent', async () => {
    const { repository, create, findByClientRequestId } = createFakeRepository()
    const url = await start(repository)
    expect((await post(url, { caption: 'hi', mediaUrl: MEDIA_URL })).status).toBe(201)
    expect((await post(url, { caption: 'hi', mediaUrl: MEDIA_URL })).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(2)
    expect(findByClientRequestId).not.toHaveBeenCalled()
  })
})

describe('GET /api/v2/posts', () => {
  it('is public and asks for the 20 newest posts', async () => {
    const { repository, listNewest } = createFakeRepository([record(3), record(2), record(1)])
    const url = await start(repository)
    const response = await fetch(url)
    expect(response.status).toBe(200)
    expect(listNewest).toHaveBeenCalledWith(20)
    const body = (await response.json()) as Array<{ _id: string; createdAt: string }>
    expect(body.map((item) => item._id)).toEqual(['id-3', 'id-2', 'id-1'])
    expect(body[0]?.createdAt).toBe('2026-12-01T00:03:00.000Z')
    expect(body.map((item) => (item as { moderatorVerified?: boolean }).moderatorVerified)).toEqual([false, false, false])
  })

  it('never returns more than 20 posts even if the repository does', async () => {
    const many = Array.from({ length: 25 }, (_, index) => record(25 - index))
    const { repository } = createFakeRepository(many)
    const url = await start(repository)
    const body = (await (await fetch(url)).json()) as unknown[]
    expect(body).toHaveLength(20)
  })

  it('answers 500 with a generic body when the repository fails', async () => {
    const { repository, listNewest } = createFakeRepository()
    listNewest.mockRejectedValueOnce(new Error('db down'))
    const url = await start(repository)
    const response = await fetch(url)
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Internal error' })
  })
})
