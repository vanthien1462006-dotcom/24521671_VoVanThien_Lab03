import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PostSchema } from '../types/post.ts'
import type { Post } from '../types/post.ts'
import { MatchResultSchema } from '../types/streak.ts'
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
const POSTS = { channel: 'posts', event: 'inserted', schema: PostSchema } as const

afterEach(() => {
  cleanup()
})

describe('usePusherDelta', () => {
  it('creates one client, subscribes to posts and binds inserted', () => {
    const fake = createFakePusher()
    renderHook(() => usePusherDelta({ ...POSTS, config, createPusher: fake.factory, onInsert: vi.fn() }))

    expect(fake.factory).toHaveBeenCalledTimes(1)
    expect(fake.factory).toHaveBeenCalledWith('test-key', { cluster: 'test-cluster' })
    expect(fake.client.subscribe).toHaveBeenCalledWith('posts')
    expect(fake.channel.bind).toHaveBeenCalledWith('inserted', expect.any(Function))
  })

  it('passes a valid payload to onInsert', () => {
    const fake = createFakePusher()
    const onInsert = vi.fn()
    renderHook(() => usePusherDelta({ ...POSTS, config, createPusher: fake.factory, onInsert }))

    fake.emit('inserted', post)

    expect(onInsert).toHaveBeenCalledTimes(1)
    expect(onInsert).toHaveBeenCalledWith(post)
  })

  it('ignores payloads that fail PostSchema', () => {
    const fake = createFakePusher()
    const onInsert = vi.fn()
    renderHook(() => usePusherDelta({ ...POSTS, config, createPusher: fake.factory, onInsert }))

    fake.emit('inserted', { ...post, mediaUrl: 'nope' })
    fake.emit('inserted', null)
    fake.emit('inserted', 'text')
    fake.emit('inserted', {})

    expect(onInsert).not.toHaveBeenCalled()
  })

  it('ignores a duplicate _id', () => {
    const fake = createFakePusher()
    const onInsert = vi.fn()
    renderHook(() => usePusherDelta({ ...POSTS, config, createPusher: fake.factory, onInsert }))

    fake.emit('inserted', post)
    fake.emit('inserted', { ...post, caption: 'again' })
    fake.emit('inserted', { ...post, _id: 'p2' })

    expect(onInsert.mock.calls.map(([received]) => (received as Post)._id)).toEqual(['p1', 'p2'])
  })

  it('tears everything down exactly once on unmount', () => {
    const fake = createFakePusher()
    const { unmount } = renderHook(() => usePusherDelta({ ...POSTS, config, createPusher: fake.factory, onInsert: vi.fn() }))

    unmount()

    expect(fake.channel.unbind_all).toHaveBeenCalledTimes(1)
    expect(fake.client.unsubscribe).toHaveBeenCalledTimes(1)
    expect(fake.client.unsubscribe).toHaveBeenCalledWith('posts')
    expect(fake.client.disconnect).toHaveBeenCalledTimes(1)
  })

  it('does not create a new client when only onInsert changes between renders', () => {
    const fake = createFakePusher()
    const { rerender } = renderHook(
      ({ onInsert }: { onInsert: (post: Post) => void }) => usePusherDelta({ ...POSTS, config, createPusher: fake.factory, onInsert }),
      { initialProps: { onInsert: vi.fn() } },
    )
    rerender({ onInsert: vi.fn() })
    rerender({ onInsert: vi.fn() })

    expect(fake.factory).toHaveBeenCalledTimes(1)
  })

  it('calls the latest onInsert', () => {
    const fake = createFakePusher()
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = renderHook(
      ({ onInsert }: { onInsert: (post: Post) => void }) => usePusherDelta({ ...POSTS, config, createPusher: fake.factory, onInsert }),
      { initialProps: { onInsert: first } },
    )
    rerender({ onInsert: second })

    fake.emit('inserted', post)

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('is a no-op without a Pusher key', () => {
    const fake = createFakePusher()
    renderHook(() => usePusherDelta({ ...POSTS, config: undefined, createPusher: fake.factory, onInsert: vi.fn() }))

    expect(fake.factory).not.toHaveBeenCalled()
  })

  it('listens on any channel and event and validates with the given schema', () => {
    const fake = createFakePusher()
    const onInsert = vi.fn()
    const match = {
      _id: 'match-8',
      matchday: 8,
      opponent: 'Riverside (sample)',
      result: 'L',
      goalsFor: 0,
      goalsAgainst: 1,
      playedAt: '2026-09-19T14:00:00.000Z',
    }
    const { unmount } = renderHook(() =>
      usePusherDelta({ config, createPusher: fake.factory, channel: 'matchday', event: 'result-recorded', schema: MatchResultSchema, onInsert }),
    )

    expect(fake.client.subscribe).toHaveBeenCalledWith('matchday')
    expect(fake.channel.bind).toHaveBeenCalledWith('result-recorded', expect.any(Function))
    fake.emit('result-recorded', { ...match, result: 'W' })
    fake.emit('result-recorded', match)
    fake.emit('result-recorded', match)
    expect(onInsert).toHaveBeenCalledTimes(1)
    expect(onInsert).toHaveBeenCalledWith(match)

    unmount()
    expect(fake.client.unsubscribe).toHaveBeenCalledWith('matchday')
  })
})

describe('usePusherDelta updates', () => {
  it('binds the update event and passes every valid update, repeats included', () => {
    const fake = createFakePusher()
    const onInsert = vi.fn()
    const onUpdate = vi.fn()
    renderHook(() =>
      usePusherDelta({ config, createPusher: fake.factory, ...POSTS, updateEvent: 'updated', onInsert, onUpdate }),
    )
    expect(fake.channel.bind).toHaveBeenCalledWith('updated', expect.any(Function))
    fake.emit('updated', post)
    fake.emit('updated', { ...post, caption: 'changed' })
    fake.emit('updated', { ...post, mediaUrl: 'nope' })
    expect(onUpdate).toHaveBeenCalledTimes(2)
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ caption: 'changed' }))
    expect(onInsert).not.toHaveBeenCalled()
  })

  it('binds no update event when none is given', () => {
    const fake = createFakePusher()
    renderHook(() => usePusherDelta({ config, createPusher: fake.factory, ...POSTS, onInsert: vi.fn() }))
    expect(fake.channel.bind).toHaveBeenCalledTimes(1)
  })
})

