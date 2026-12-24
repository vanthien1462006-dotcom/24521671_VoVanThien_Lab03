import { describe, expect, it, vi } from 'vitest'
import { fetchMatches, fetchPosts } from './api.ts'
import type { FetchLike } from './api.ts'

const post = {
  _id: 'p1',
  authorUid: 'uid-1',
  username: 'sample_user',
  caption: 'Sample caption',
  mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
  createdAt: '2026-12-11T07:00:00.000Z',
}

function fakeResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: () => Promise.resolve(body),
  }
}

describe('fetchPosts', () => {
  it('returns parsed posts and calls the posts route', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse([post])))
    const posts = await fetchPosts({ fetchImpl })

    expect(posts).toEqual([post])
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(fetchImpl.mock.calls[0]?.[0]).toBe('/api/v2/posts')
  })

  it('prefixes the configured API base URL', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse([])))
    await fetchPosts({ fetchImpl, baseUrl: 'https://api.example.invalid' })
    expect(fetchImpl.mock.calls[0]?.[0]).toBe('https://api.example.invalid/api/v2/posts')
  })

  it('passes the abort signal through', async () => {
    const controller = new AbortController()
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse([])))
    await fetchPosts({ fetchImpl, signal: controller.signal })
    expect(fetchImpl.mock.calls[0]?.[1]?.signal).toBe(controller.signal)
  })

  it('throws when the response is not ok, even if the body looks valid', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse([post], { ok: false, status: 500 })))
    await expect(fetchPosts({ fetchImpl })).rejects.toThrowError(/500/)
  })

  it('throws when the payload fails Zod validation', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse([{ ...post, mediaUrl: 'nope' }])))
    await expect(fetchPosts({ fetchImpl })).rejects.toThrowError(/invalid/i)
  })

  it('throws when the payload is not an array', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse({ posts: [] })))
    await expect(fetchPosts({ fetchImpl })).rejects.toThrowError(/invalid/i)
  })

  it('propagates an abort rejection unchanged', async () => {
    const abort = new DOMException('Aborted', 'AbortError')
    const fetchImpl = vi.fn<FetchLike>(() => Promise.reject(abort))
    await expect(fetchPosts({ fetchImpl })).rejects.toBe(abort)
  })
})

describe('fetchMatches', () => {
  const match = {
    _id: 'match-1',
    matchday: 1,
    opponent: 'Riverside (sample)',
    result: 'L',
    goalsFor: 0,
    goalsAgainst: 1,
    playedAt: '2026-09-19T14:00:00.000Z',
    createdAt: '2026-09-19T16:00:00.000Z',
  }

  it('calls the matches route with the base URL and signal and returns parsed matches', async () => {
    const controller = new AbortController()
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(fakeResponse([match])))
    const matches = await fetchMatches({ fetchImpl, baseUrl: 'https://api.example.invalid', signal: controller.signal })
    expect(fetchImpl).toHaveBeenCalledWith('https://api.example.invalid/api/v2/matches', { signal: controller.signal })
    expect(matches).toEqual([
      { _id: 'match-1', matchday: 1, opponent: 'Riverside (sample)', result: 'L', goalsFor: 0, goalsAgainst: 1, playedAt: '2026-09-19T14:00:00.000Z' },
    ])
  })

  it('throws on a non-ok status and on an invalid payload', async () => {
    await expect(fetchMatches({ fetchImpl: () => Promise.resolve(fakeResponse([], { ok: false, status: 500 })) })).rejects.toThrow(/500/)
    await expect(fetchMatches({ fetchImpl: () => Promise.resolve(fakeResponse([{ ...match, result: 'W' }])) })).rejects.toThrow(/invalid/)
  })
})

