import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { startPostsChangeStream } from './postsChangeStream.ts'
import type { PostsCollection } from './postsChangeStream.ts'
import type { Publisher } from './pusher.ts'

class FakeStream extends EventEmitter {
  close = vi.fn(() => Promise.resolve())
}

class FakeObjectId {
  readonly hex: string

  constructor(hex: string) {
    this.hex = hex
  }

  toString(): string {
    return this.hex
  }
}

function setup() {
  const stream = new FakeStream()
  const watch = vi.fn(() => stream)
  const collection: PostsCollection = { watch }
  const trigger = vi.fn(() => Promise.resolve())
  const publisher: Publisher = { trigger }
  const onError = vi.fn()
  const onPublishError = vi.fn()
  const handle = startPostsChangeStream({ collection, publisher, onError, onPublishError })
  return { stream, watch, trigger, onError, onPublishError, handle }
}

const insertedAt = new Date('2026-12-11T07:00:00.000Z')

function insertEvent(overrides: Record<string, unknown> = {}) {
  return {
    operationType: 'insert',
    fullDocument: {
      _id: new FakeObjectId('6650f0c2a1b2c3d4e5f60718'),
      authorUid: 'uid-1',
      username: 'sample_user',
      caption: 'Sample caption',
      mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
      createdAt: insertedAt,
      updatedAt: insertedAt,
      __v: 0,
      ...overrides,
    },
  }
}

describe('startPostsChangeStream', () => {
  it('watches inserts and updates, with the looked-up document for updates', () => {
    const { watch } = setup()
    expect(watch).toHaveBeenCalledTimes(1)
    const [pipeline, options] = watch.mock.calls[0] as unknown as [unknown, unknown]
    expect(pipeline).toEqual([{ $match: { operationType: { $in: ['insert', 'update'] } } }])
    expect(options).toEqual({ fullDocument: 'updateLookup' })
  })

  it('publishes an updated post on posts / updated with moderatorVerified', () => {
    const { stream, trigger } = setup()
    stream.emit('change', { ...insertEvent({ moderatorVerified: true }), operationType: 'update' })
    expect(trigger).toHaveBeenCalledWith('posts', 'updated', expect.objectContaining({ _id: '6650f0c2a1b2c3d4e5f60718', moderatorVerified: true }))
  })

  it('publishes the full document on posts / inserted with _id as a string and ISO dates', () => {
    const { stream, trigger } = setup()
    stream.emit('change', insertEvent())

    expect(trigger).toHaveBeenCalledTimes(1)
    expect(trigger).toHaveBeenCalledWith('posts', 'inserted', {
      _id: '6650f0c2a1b2c3d4e5f60718',
      authorUid: 'uid-1',
      username: 'sample_user',
      caption: 'Sample caption',
      mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
      createdAt: '2026-12-11T07:00:00.000Z',
      updatedAt: '2026-12-11T07:00:00.000Z',
      moderatorVerified: false,
    })
  })

  it('carries the clientRequestId when the document has one', () => {
    const { stream, trigger } = setup()
    stream.emit('change', insertEvent({ clientRequestId: '0f8fad5b-d9cb-469f-a165-70867728950e' }))
    expect(trigger).toHaveBeenCalledWith(
      'posts',
      'inserted',
      expect.objectContaining({ clientRequestId: '0f8fad5b-d9cb-469f-a165-70867728950e' }),
    )
  })

  it('never publishes internal fields such as __v', () => {
    const { stream, trigger } = setup()
    stream.emit('change', insertEvent())
    const payload = (trigger.mock.calls[0] as unknown as [string, string, Record<string, unknown>])[2]
    expect('__v' in payload).toBe(false)
  })

  it('ignores events that are neither inserts nor updates, and malformed documents', () => {
    const { stream, trigger } = setup()
    stream.emit('change', { ...insertEvent(), operationType: 'delete' })
    stream.emit('change', { ...insertEvent(), operationType: 'replace' })
    stream.emit('change', insertEvent({ caption: 42 }))
    stream.emit('change', { operationType: 'insert' })
    expect(trigger).not.toHaveBeenCalled()
  })

  it('reports a failed publish without closing the stream', async () => {
    const { stream, trigger, onPublishError, onError, handle } = setup()
    trigger.mockRejectedValueOnce(new Error('network down'))
    stream.emit('change', insertEvent())
    await vi.waitFor(() => expect(onPublishError).toHaveBeenCalledTimes(1))
    expect(onError).not.toHaveBeenCalled()
    expect(stream.close).not.toHaveBeenCalled()
    await handle.stop()
  })

  it('calls onError and closes the stream when the stream errors', async () => {
    const { stream, onError } = setup()
    const failure = new Error('stream failed')
    stream.emit('error', failure)

    await vi.waitFor(() => expect(stream.close).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith(failure)
  })

  it('closes on stop and is idempotent', async () => {
    const { stream, handle } = setup()
    await handle.stop()
    await handle.stop()
    expect(stream.close).toHaveBeenCalledTimes(1)
  })

  it('does not publish after stop', async () => {
    const { stream, trigger, handle } = setup()
    await handle.stop()
    stream.emit('change', insertEvent())
    expect(trigger).not.toHaveBeenCalled()
  })
})
