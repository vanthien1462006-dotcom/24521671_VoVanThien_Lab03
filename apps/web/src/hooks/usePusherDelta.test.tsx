import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Post } from '../types/post.ts'
import { usePusherDelta } from './usePusherDelta.ts'
import type { PusherFactory } from './usePusherDelta.ts'

const post: Post = {
  _id: 'p1',
  authorUid: 'uid-1',
  username: 'sample_user',
  caption: 'Sample caption',
  mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
  createdAt: '2026-12-11T07:00:00.000Z',
}

function createFakePusher() {
  const handlers = new Map<string, (data: unknown) => void>()
  const channel = {
    bind: vi.fn((event: string, handler: (data: unknown) => void) => {
      handlers.set(event, handler)
    }),
    unbind_all: vi.fn(),
  }
  const client = {
    subscribe: vi.fn(() => channel),
    unsubscribe: vi.fn(),
    disconnect: vi.fn(),
  }
  const factory = vi.fn<PusherFactory>(() => client)
  return {
    factory,
    client,
    channel,
    emit(event: string, data: unknown) {
      handlers.get(event)?.(data)
    },
  }
}

const config = { key: 'test-key', cluster: 'test-cluster' }

afterEach(() => {
  cleanup()
})

describe('usePusherDelta', () => {
  it('creates one client, subscribes to posts and binds inserted', () => {
    const fake = createFakePusher()
    renderHook(() => usePusherDelta({ config, createPusher: fake.factory, onPost: vi.fn() }))

    expect(fake.factory).toHaveBeenCalledTimes(1)
    expect(fake.factory).toHaveBeenCalledWith('test-key', { cluster: 'test-cluster' })
    expect(fake.client.subscribe).toHaveBeenCalledWith('posts')
    expect(fake.channel.bind).toHaveBeenCalledWith('inserted', expect.any(Function))
  })

  it('passes a valid payload to onPost', () => {
    const fake = createFakePusher()
    const onPost = vi.fn()
    renderHook(() => usePusherDelta({ config, createPusher: fake.factory, onPost }))

    fake.emit('inserted', post)

    expect(onPost).toHaveBeenCalledTimes(1)
    expect(onPost).toHaveBeenCalledWith(post)
  })

  it('ignores payloads that fail PostSchema', () => {
    const fake = createFakePusher()
    const onPost = vi.fn()
    renderHook(() => usePusherDelta({ config, createPusher: fake.factory, onPost }))

    fake.emit('inserted', { ...post, mediaUrl: 'nope' })
    fake.emit('inserted', null)
    fake.emit('inserted', 'text')
    fake.emit('inserted', {})

    expect(onPost).not.toHaveBeenCalled()
  })

  it('ignores a duplicate _id', () => {
    const fake = createFakePusher()
    const onPost = vi.fn()
    renderHook(() => usePusherDelta({ config, createPusher: fake.factory, onPost }))

    fake.emit('inserted', post)
    fake.emit('inserted', { ...post, caption: 'again' })
    fake.emit('inserted', { ...post, _id: 'p2' })

    expect(onPost.mock.calls.map(([received]) => (received as Post)._id)).toEqual(['p1', 'p2'])
  })

  it('tears everything down exactly once on unmount', () => {
    const fake = createFakePusher()
    const { unmount } = renderHook(() => usePusherDelta({ config, createPusher: fake.factory, onPost: vi.fn() }))

    unmount()

    expect(fake.channel.unbind_all).toHaveBeenCalledTimes(1)
    expect(fake.client.unsubscribe).toHaveBeenCalledTimes(1)
    expect(fake.client.unsubscribe).toHaveBeenCalledWith('posts')
    expect(fake.client.disconnect).toHaveBeenCalledTimes(1)
  })

  it('does not create a new client when only onPost changes between renders', () => {
    const fake = createFakePusher()
    const { rerender } = renderHook(
      ({ onPost }: { onPost: (post: Post) => void }) => usePusherDelta({ config, createPusher: fake.factory, onPost }),
      { initialProps: { onPost: vi.fn() } },
    )
    rerender({ onPost: vi.fn() })
    rerender({ onPost: vi.fn() })

    expect(fake.factory).toHaveBeenCalledTimes(1)
  })

  it('calls the latest onPost', () => {
    const fake = createFakePusher()
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = renderHook(
      ({ onPost }: { onPost: (post: Post) => void }) => usePusherDelta({ config, createPusher: fake.factory, onPost }),
      { initialProps: { onPost: first } },
    )
    rerender({ onPost: second })

    fake.emit('inserted', post)

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('is a no-op without a Pusher key', () => {
    const fake = createFakePusher()
    renderHook(() => usePusherDelta({ config: undefined, createPusher: fake.factory, onPost: vi.fn() }))

    expect(fake.factory).not.toHaveBeenCalled()
  })
})
