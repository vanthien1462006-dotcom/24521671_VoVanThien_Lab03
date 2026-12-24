import { describe, expect, it, vi } from 'vitest'
import type { QueueRecord } from '../types/offlineQueue.ts'
import { classifyFlushError, createQueueFlusher, flushQueue, memoryQueueStore } from './offlineQueue.ts'
import { SubmitStepError } from './submitEvidencePost.ts'

const blob = new Blob([new Uint8Array(4)], { type: 'image/png' })

function record(id: string, createdAt: number, overrides: Partial<QueueRecord> = {}): QueueRecord {
  return { clientRequestId: id, caption: `caption ${id}`, file: blob, createdAt, attempts: 0, ...overrides }
}

function tokens() {
  let count = 0
  return vi.fn(() => {
    count += 1
    return Promise.resolve(`token-${count}`)
  })
}

describe('memoryQueueStore', () => {
  it('puts, lists, replaces by clientRequestId and removes', async () => {
    const store = memoryQueueStore()
    await store.put(record('a', 2))
    await store.put(record('b', 1))
    await store.put(record('a', 2, { attempts: 3 }))
    const listed = await store.list()
    expect(listed.map((item) => [item.clientRequestId, item.attempts])).toEqual([
      ['a', 3],
      ['b', 0],
    ])
    await store.remove('a')
    expect((await store.list()).map((item) => item.clientRequestId)).toEqual(['b'])
  })

  it('hands out copies, so callers cannot change stored records', async () => {
    const store = memoryQueueStore([record('a', 1)])
    const [first] = await store.list()
    if (first) first.attempts = 99
    expect((await store.list())[0]?.attempts).toBe(0)
  })
})

describe('classifyFlushError', () => {
  it('treats a TypeError, an XHR network error and a timeout as network failures', () => {
    expect(classifyFlushError(new TypeError('Failed to fetch'))).toBe('network')
    expect(classifyFlushError(new SubmitStepError('upload', 'failed', { cause: new Error('Upload failed: network error') }))).toBe('network')
    expect(classifyFlushError(new SubmitStepError('create', 'timeout'))).toBe('network')
    expect(classifyFlushError(new SubmitStepError('sign', 'failed', { cause: new TypeError('Failed to fetch') }))).toBe('network')
  })

  it('treats a 4xx answer as rejected and anything else as retry later', () => {
    const rejected = new SubmitStepError('create', 'failed', { cause: new Error('Request to /api/v2/posts failed with status 409') })
    expect(classifyFlushError(rejected)).toBe('rejected')
    expect(classifyFlushError(new Error('Upload failed with status 400'))).toBe('rejected')
    expect(classifyFlushError(new Error('Request to /api/v2/posts failed with status 503'))).toBe('later')
    expect(classifyFlushError(new Error('something odd'))).toBe('later')
  })
})

describe('flushQueue', () => {
  it('sends oldest first with a fresh token per item and removes each sent item', async () => {
    const store = memoryQueueStore([record('new', 30), record('old', 10), record('mid', 20)])
    const getToken = tokens()
    const send = vi.fn<(item: QueueRecord, token: string) => Promise<void>>(() => Promise.resolve())
    const report = await flushQueue({ store, getToken, send })
    expect(send.mock.calls.map(([item, token]) => [item.clientRequestId, token])).toEqual([
      ['old', 'token-1'],
      ['mid', 'token-2'],
      ['new', 'token-3'],
    ])
    expect(await store.list()).toEqual([])
    expect(report).toEqual({ sent: ['old', 'mid', 'new'], rejected: [], stoppedAt: undefined })
  })

  it('stops at the first network failure and keeps that item and the rest, counting the attempt', async () => {
    const store = memoryQueueStore([record('a', 1), record('b', 2), record('c', 3)])
    const send = vi.fn((item: QueueRecord) =>
      item.clientRequestId === 'b' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(),
    )
    const report = await flushQueue({ store, getToken: tokens(), send })
    expect(send).toHaveBeenCalledTimes(2)
    expect(report).toEqual({ sent: ['a'], rejected: [], stoppedAt: 'b' })
    const left = await store.list()
    expect(left.map((item) => [item.clientRequestId, item.attempts, item.failed ?? false])).toEqual([
      ['b', 1, false],
      ['c', 0, false],
    ])
  })

  it('marks an item failed on a 4xx answer, goes on with the next, and never sends it again', async () => {
    const store = memoryQueueStore([record('a', 1), record('b', 2)])
    const send = vi.fn((item: QueueRecord) =>
      item.clientRequestId === 'a'
        ? Promise.reject(new SubmitStepError('create', 'failed', { cause: new Error('failed with status 400') }))
        : Promise.resolve(),
    )
    const report = await flushQueue({ store, getToken: tokens(), send })
    expect(report).toEqual({ sent: ['b'], rejected: ['a'], stoppedAt: undefined })
    expect((await store.list()).map((item) => [item.clientRequestId, item.failed])).toEqual([['a', true]])

    send.mockClear()
    await flushQueue({ store, getToken: tokens(), send })
    expect(send).not.toHaveBeenCalled()
  })

  it('stops without sending when no token can be had', async () => {
    const store = memoryQueueStore([record('a', 1)])
    const send = vi.fn(() => Promise.resolve())
    const report = await flushQueue({ store, getToken: () => Promise.reject(new Error('Not signed in')), send })
    expect(send).not.toHaveBeenCalled()
    expect(report.stoppedAt).toBe('a')
    expect(await store.list()).toHaveLength(1)
  })
})

describe('createQueueFlusher', () => {
  it('joins a running flush, so no item is sent twice', async () => {
    const store = memoryQueueStore([record('a', 1), record('b', 2)])
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const send = vi.fn(async () => {
      await held
    })
    const flush = createQueueFlusher({ store, getToken: tokens(), send })
    const first = flush()
    const second = flush()
    release()
    const [one, two] = await Promise.all([first, second])
    expect(one).toBe(two)
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('starts a new flush once the previous one ended', async () => {
    const store = memoryQueueStore([record('a', 1)])
    const send = vi.fn(() => Promise.resolve())
    const flush = createQueueFlusher({ store, getToken: tokens(), send })
    await flush()
    await store.put(record('b', 2))
    await flush()
    expect(send).toHaveBeenCalledTimes(2)
  })
})
