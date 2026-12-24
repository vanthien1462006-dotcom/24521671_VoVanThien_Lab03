import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { MATCHDAY_CHANNEL, RESULT_RECORDED_EVENT, startCollectionChangeStream, toMatchPayload } from './collectionChangeStream.ts'
import type { WatchableCollection } from './collectionChangeStream.ts'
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

const at = new Date('2026-09-19T14:00:00.000Z')

function matchInsert(overrides: Record<string, unknown> = {}) {
  return {
    operationType: 'insert',
    fullDocument: {
      _id: new FakeObjectId('match-8'),
      matchday: 8,
      opponent: 'Riverside (sample)',
      result: 'L',
      goalsFor: 0,
      goalsAgainst: 1,
      playedAt: at,
      createdAt: at,
      updatedAt: at,
      __v: 0,
      ...overrides,
    },
  }
}

function setup() {
  const stream = new FakeStream()
  const watch = vi.fn(() => stream)
  const collection: WatchableCollection = { watch }
  const trigger = vi.fn(() => Promise.resolve())
  const publisher: Publisher = { trigger }
  const onError = vi.fn()
  const onPublishError = vi.fn()
  const handle = startCollectionChangeStream({
    collection,
    channel: MATCHDAY_CHANNEL,
    event: RESULT_RECORDED_EVENT,
    toPayload: toMatchPayload,
    publisher,
    onError,
    onPublishError,
  })
  return { stream, watch, trigger, onError, onPublishError, handle }
}

describe('startCollectionChangeStream with matches', () => {
  it('watches inserts only, on the given collection', () => {
    const { watch } = setup()
    expect(watch).toHaveBeenCalledWith([{ $match: { operationType: 'insert' } }])
  })

  it('publishes an inserted match on matchday / result-recorded with a string id and ISO dates', () => {
    const { stream, trigger } = setup()
    stream.emit('change', matchInsert())
    expect(MATCHDAY_CHANNEL).toBe('matchday')
    expect(RESULT_RECORDED_EVENT).toBe('result-recorded')
    expect(trigger).toHaveBeenCalledWith('matchday', 'result-recorded', {
      _id: 'match-8',
      matchday: 8,
      opponent: 'Riverside (sample)',
      result: 'L',
      goalsFor: 0,
      goalsAgainst: 1,
      playedAt: at.toISOString(),
      createdAt: at.toISOString(),
      updatedAt: at.toISOString(),
    })
  })

  it('skips updates and documents the payload builder rejects', () => {
    const { stream, trigger } = setup()
    stream.emit('change', { ...matchInsert(), operationType: 'update' })
    stream.emit('change', matchInsert({ result: 'X' }))
    stream.emit('change', matchInsert({ matchday: 'eight' }))
    stream.emit('change', { operationType: 'insert' })
    expect(trigger).not.toHaveBeenCalled()
  })

  it('reports a failed publish and keeps running', async () => {
    const { stream, trigger, onPublishError } = setup()
    const failure = new Error('publish failed')
    trigger.mockRejectedValueOnce(failure)
    stream.emit('change', matchInsert())
    await vi.waitFor(() => expect(onPublishError).toHaveBeenCalledWith(failure))
    stream.emit('change', matchInsert({ matchday: 9 }))
    expect(trigger).toHaveBeenCalledTimes(2)
  })

  it('calls onError and closes when the stream fails, and stop is idempotent', async () => {
    const { stream, onError, handle } = setup()
    stream.emit('error', new Error('stream failed'))
    expect(onError).toHaveBeenCalledTimes(1)
    await handle.stop()
    await handle.stop()
    expect(stream.close).toHaveBeenCalledTimes(1)
  })

  it('does not publish after stop', async () => {
    const { stream, trigger, handle } = setup()
    await handle.stop()
    stream.emit('change', matchInsert())
    expect(trigger).not.toHaveBeenCalled()
  })
})

describe('toMatchPayload', () => {
  it('returns undefined for a document that is not a match', () => {
    expect(toMatchPayload({ caption: 'a post' })).toBeUndefined()
  })

  it('carries the clientRequestId and never the recorder uid', () => {
    const at = new Date('2026-09-19T14:00:00.000Z')
    const payload = toMatchPayload({
      _id: '6650f0c2a1b2c3d4e5f60718',
      matchday: 8,
      opponent: 'Riverside (sample)',
      result: 'L',
      goalsFor: 0,
      goalsAgainst: 1,
      playedAt: at,
      createdAt: at,
      recordedByUid: 'uid-1',
      clientRequestId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    })
    expect(payload).toMatchObject({ clientRequestId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
    expect(payload).not.toHaveProperty('recordedByUid')
  })
})

describe('startCollectionChangeStream with an update event', () => {
  function setupWithUpdates() {
    const stream = new FakeStream()
    const watch = vi.fn<WatchableCollection['watch']>(() => stream)
    const trigger = vi.fn(() => Promise.resolve())
    startCollectionChangeStream({
      collection: { watch },
      channel: 'posts',
      event: 'inserted',
      updateEvent: 'updated',
      toPayload: (doc) => (typeof doc === 'object' && doc !== null ? { ...doc } : undefined),
      publisher: { trigger },
      onError: vi.fn(),
    })
    return { stream, watch, trigger }
  }

  it('watches inserts and updates with the looked-up full document', () => {
    const { watch } = setupWithUpdates()
    expect(watch).toHaveBeenCalledWith([{ $match: { operationType: { $in: ['insert', 'update'] } } }], {
      fullDocument: 'updateLookup',
    })
  })

  it('publishes an update on the update event and an insert on the insert event', () => {
    const { stream, trigger } = setupWithUpdates()
    stream.emit('change', { operationType: 'update', fullDocument: { _id: 'a', moderatorVerified: true } })
    stream.emit('change', { operationType: 'insert', fullDocument: { _id: 'b' } })
    expect(trigger).toHaveBeenNthCalledWith(1, 'posts', 'updated', { _id: 'a', moderatorVerified: true })
    expect(trigger).toHaveBeenNthCalledWith(2, 'posts', 'inserted', { _id: 'b' })
  })

  it('skips an update whose document is gone (null full document)', () => {
    const { stream, trigger } = setupWithUpdates()
    stream.emit('change', { operationType: 'update', fullDocument: null })
    expect(trigger).not.toHaveBeenCalled()
  })
})

