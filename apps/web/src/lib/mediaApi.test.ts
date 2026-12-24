import { describe, expect, it, vi } from 'vitest'
import { createPost, fetchMyRoles, requestSignature, setPostVerified } from './mediaApi.ts'
import type { FetchLike } from './mediaApi.ts'

const signResponse = {
  uploadUrl: 'https://api.cloudinary.com/v1_1/sample-cloud/image/upload',
  apiKey: 'sample-key',
  cloudName: 'sample-cloud',
  timestamp: 1765440000,
  folder: 'evidence-feed',
  signature: 'sig-abc',
  expiresAt: 1765443600,
}

const postResponse = {
  _id: 'p1',
  authorUid: 'uid-1',
  username: 'sample_user',
  caption: 'A caption',
  mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
  createdAt: '2026-12-11T07:00:00.000Z',
  updatedAt: '2026-12-11T07:00:00.000Z',
}

function fakeResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return { ok: init.ok ?? true, status: init.status ?? 200, json: () => Promise.resolve(body) }
}

describe('requestSignature', () => {
  it('posts the MIME type and size with the Bearer token and parses the response', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse(signResponse)))
    const result = await requestSignature({ mimeType: 'image/png', size: 1234, token: 'tok-1', fetchImpl })

    expect(result).toEqual(signResponse)
    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('/api/v2/media/sign')
    expect(init?.method).toBe('POST')
    expect(init?.headers?.authorization).toBe('Bearer tok-1')
    expect(init?.headers?.['content-type']).toBe('application/json')
    expect(JSON.parse(init?.body ?? '')).toEqual({ mimeType: 'image/png', size: 1234 })
  })

  it('prefixes the base URL and passes the abort signal', async () => {
    const controller = new AbortController()
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse(signResponse)))
    await requestSignature({
      mimeType: 'image/png',
      size: 1,
      token: 't',
      fetchImpl,
      baseUrl: 'https://api.example.invalid',
      signal: controller.signal,
    })
    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('https://api.example.invalid/api/v2/media/sign')
    expect(init?.signal).toBe(controller.signal)
  })

  it('throws on a non-ok response even when the body looks valid', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse(signResponse, { ok: false, status: 401 })))
    await expect(requestSignature({ mimeType: 'image/png', size: 1, token: 't', fetchImpl })).rejects.toThrowError(/401/)
  })

  it('throws when the response fails validation, including a leaked extra field', async () => {
    for (const body of [{}, { ...signResponse, apiSecret: 'leak' }, { ...signResponse, timestamp: 'x' }]) {
      const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse(body)))
      await expect(requestSignature({ mimeType: 'image/png', size: 1, token: 't', fetchImpl })).rejects.toThrowError(
        /invalid/i,
      )
    }
  })
})

describe('createPost', () => {
  it('posts the caption and media URL with the Bearer token and parses the post', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse(postResponse, { status: 201 })))
    const result = await createPost({
      caption: 'A caption',
      mediaUrl: postResponse.mediaUrl,
      token: 'tok-2',
      fetchImpl,
    })

    expect(result._id).toBe('p1')
    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('/api/v2/posts')
    expect(init?.headers?.authorization).toBe('Bearer tok-2')
    expect(JSON.parse(init?.body ?? '')).toEqual({ caption: 'A caption', mediaUrl: postResponse.mediaUrl })
  })

  it('sends the clientRequestId when one is given', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse(postResponse, { status: 201 })))
    const clientRequestId = '0f8fad5b-d9cb-469f-a165-70867728950e'
    await createPost({ caption: 'A caption', mediaUrl: postResponse.mediaUrl, token: 't', clientRequestId, fetchImpl })
    const [, init] = fetchImpl.mock.calls[0] ?? []
    expect(JSON.parse(init?.body ?? '')).toEqual({ caption: 'A caption', mediaUrl: postResponse.mediaUrl, clientRequestId })
  })

  it('throws on a non-ok response and on an invalid post', async () => {
    const failing = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({}, { ok: false, status: 400 })))
    await expect(
      createPost({ caption: 'c', mediaUrl: postResponse.mediaUrl, token: 't', fetchImpl: failing }),
    ).rejects.toThrowError(/400/)

    const invalid = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({ ...postResponse, mediaUrl: 'nope' })))
    await expect(
      createPost({ caption: 'c', mediaUrl: postResponse.mediaUrl, token: 't', fetchImpl: invalid }),
    ).rejects.toThrowError(/invalid/i)
  })

  it('never puts the token in an error message', async () => {
    const failing = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({}, { ok: false, status: 500 })))
    const error: unknown = await createPost({
      caption: 'c',
      mediaUrl: postResponse.mediaUrl,
      token: 'super-secret-token',
      fetchImpl: failing,
    }).catch((caught: unknown) => caught)
    expect((error as Error).message).not.toContain('super-secret-token')
  })
})

describe('fetchMyRoles', () => {
  it('gets the role names with the Bearer token and no body', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({ roles: ['member', 'moderator'] })))
    expect(await fetchMyRoles({ token: 'tok-3', fetchImpl, baseUrl: 'https://api.example.test' })).toEqual(['member', 'moderator'])
    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('https://api.example.test/api/v2/users/me')
    expect(init?.method).toBe('GET')
    expect(init?.headers.authorization).toBe('Bearer tok-3')
    expect(init?.body).toBeUndefined()
  })

  it('treats 503 (no database configured) as no roles, and throws on other failures', async () => {
    const unavailable = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({}, { ok: false, status: 503 })))
    expect(await fetchMyRoles({ token: 't', fetchImpl: unavailable })).toEqual([])
    const failing = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({}, { ok: false, status: 500 })))
    await expect(fetchMyRoles({ token: 't', fetchImpl: failing })).rejects.toThrow(/500/)
  })

  it('drops role names it does not know', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({ roles: ['moderator', 'owner'] })))
    expect(await fetchMyRoles({ token: 't', fetchImpl })).toEqual(['moderator'])
  })
})

describe('setPostVerified', () => {
  it('POSTs to verify and DELETEs to unverify, returning the new state', async () => {
    const fetchImpl = vi.fn<FetchLike>((_url, init) =>
      Promise.resolve(fakeResponse({ _id: 'p1', moderatorVerified: init.method === 'POST' })),
    )
    expect(await setPostVerified({ postId: 'p1', verified: true, token: 't', fetchImpl })).toBe(true)
    expect(await setPostVerified({ postId: 'p1', verified: false, token: 't', fetchImpl })).toBe(false)
    expect(fetchImpl.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
      ['/api/v2/posts/p1/verify', 'POST'],
      ['/api/v2/posts/p1/verify', 'DELETE'],
    ])
  })

  it('encodes the post id and throws on a failure', async () => {
    const forbidden = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({}, { ok: false, status: 403 })))
    await expect(setPostVerified({ postId: 'a/b', verified: true, token: 't', fetchImpl: forbidden })).rejects.toThrow(/403/)
    expect(forbidden.mock.calls[0]?.[0]).toBe('/api/v2/posts/a%2Fb/verify')
  })
})

