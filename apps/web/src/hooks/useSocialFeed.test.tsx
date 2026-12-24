import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Post } from '../types/post.ts'
import { useSocialFeed } from './useSocialFeed.ts'
import type { PusherFactory } from './usePusherDelta.ts'

function makePost(id: string): Post {
  return {
    _id: id,
    authorUid: 'uid-1',
    username: 'sample_user',
    caption: `caption ${id}`,
    mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
    createdAt: '2026-12-11T07:00:00.000Z',
  }
}

function createFakePusher() {
  const handlers = new Map<string, (data: unknown) => void>()
  const channel = {
    bind: vi.fn((event: string, next: (data: unknown) => void) => {
      handlers.set(event, next)
    }),
    unbind_all: vi.fn(),
  }
  const client = { subscribe: vi.fn(() => channel), unsubscribe: vi.fn(), disconnect: vi.fn() }
  const factory = vi.fn<PusherFactory>(() => client)
  return {
    factory,
    client,
    emit(data: unknown, event = 'inserted') {
      act(() => {
        handlers.get(event)?.(data)
      })
    },
  }
}

const config = { key: 'k', cluster: 'c' }

afterEach(() => {
  cleanup()
})

function ids(posts: readonly Post[]): string[] {
  return posts.map((post) => post._id)
}

describe('useSocialFeed', () => {
  it('starts loading, then becomes ready with the loaded posts', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([makePost('a'), makePost('b')]))
    const { result } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(ids(result.current.posts)).toEqual(['a', 'b'])
  })

  it('reports error when loading fails', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.reject(new Error('boom')))
    const { result } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.posts).toEqual([])
  })

  it('loads once across re-renders', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([]))
    const { rerender } = renderHook(() =>
      useSocialFeed({ load: () => load(), pusherConfig: config, createPusher: pusher.factory }),
    )
    rerender()
    rerender()
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1))
  })

  it('prepends a realtime post and ignores a duplicate', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([makePost('a')]))
    const { result } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    pusher.emit(makePost('b'))
    expect(ids(result.current.posts)).toEqual(['b', 'a'])

    const before = result.current.posts
    pusher.emit(makePost('a'))
    expect(result.current.posts).toBe(before)
  })

  it('keeps a realtime post that arrives before the load finishes', async () => {
    const pusher = createFakePusher()
    let finish: (posts: Post[]) => void = () => undefined
    const load = vi.fn(
      () =>
        new Promise<Post[]>((resolve) => {
          finish = resolve
        }),
    )
    const { result } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))

    pusher.emit(makePost('new'))
    await act(async () => {
      finish([makePost('new'), makePost('old')])
      await Promise.resolve()
    })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(ids(result.current.posts)).toEqual(['new', 'old'])
  })

  it('aborts the request on unmount and stays silent about it', async () => {
    const pusher = createFakePusher()
    let received: AbortSignal | undefined
    const load = vi.fn(
      (signal: AbortSignal) =>
        new Promise<Post[]>((_resolve, reject) => {
          received = signal
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    )
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { result, unmount } = renderHook(() =>
      useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }),
    )

    unmount()
    await Promise.resolve()

    expect(received?.aborted).toBe(true)
    expect(result.current.status).toBe('loading')
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('closes the realtime connection on unmount', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([]))
    const { unmount } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))
    unmount()
    expect(pusher.client.disconnect).toHaveBeenCalledTimes(1)
  })
})

describe('useSocialFeed addPost', () => {
  it('adds a created post once, even when realtime delivers the same post afterwards', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([makePost('a')]))
    const { result } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.addPost(makePost('mine')))
    expect(ids(result.current.posts)).toEqual(['mine', 'a'])

    pusher.emit(makePost('mine'))
    expect(ids(result.current.posts)).toEqual(['mine', 'a'])

    act(() => result.current.addPost(makePost('mine')))
    expect(ids(result.current.posts)).toEqual(['mine', 'a'])
  })
})

describe('useSocialFeed updates', () => {
  it('replaces a shown post when an updated event arrives', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([makePost('a'), makePost('b')]))
    const { result } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    pusher.emit({ ...makePost('b'), caption: 'edited' }, 'updated')
    expect(ids(result.current.posts)).toEqual(['a', 'b'])
    expect(result.current.posts[1]?.caption).toBe('edited')
  })
})

describe('useSocialFeed dispatch', () => {
  it('runs feed actions through the reducer, and a confirmed post survives the first load', async () => {
    const pusher = createFakePusher()
    let finish: (posts: Post[]) => void = () => undefined
    const load = vi.fn(
      () =>
        new Promise<Post[]>((resolve) => {
          finish = resolve
        }),
    )
    const { result } = renderHook(() => useSocialFeed({ load, pusherConfig: config, createPusher: pusher.factory }))

    act(() => result.current.dispatch({ type: 'CONFIRMED', post: makePost('mine') }))
    await act(async () => {
      finish([makePost('old')])
      await Promise.resolve()
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(ids(result.current.posts)).toEqual(['mine', 'old'])

    pusher.emit(makePost('mine'))
    act(() => result.current.dispatch({ type: 'CONFIRMED', post: makePost('mine') }))
    expect(ids(result.current.posts)).toEqual(['mine', 'old'])
  })
})
