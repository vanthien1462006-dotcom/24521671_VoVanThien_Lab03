import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { startMessageChangeStream } from './changeStream.js'
import { ROOM_IDS } from '../chat/rooms.js'

test('broadcasts room-scoped insert payloads with the full stable identity', async () => {
  const stream = new EventEmitter()
  stream.close = async () => { stream.closed = true }
  let watched
  const calls = []
  const stop = startMessageChangeStream({
    MessageModel: { watch: (...args) => { watched = args; return stream } },
    pusher: { trigger: async (...args) => calls.push(args) },
  })
  stream.emit('change', { operationType: 'insert', fullDocument: {
    _id: { toString: () => 'stable-id-1' }, roomId: 'appeals', text: 'Review this', senderUid: 'u1', senderName: 'Member', role: 'member', createdAt: 'time',
  } })
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(watched[0], [{ $match: { operationType: 'insert', 'fullDocument.roomId': { $in: ['appeals', 'hen-ho'] } } }])
  assert.deepEqual(watched[1], { fullDocument: 'default' })
  assert.deepEqual(calls, [['room-appeals', 'chat-message', {
    _id: 'stable-id-1', roomId: 'appeals', text: 'Review this', senderUid: 'u1', senderName: 'Member', role: 'member', createdAt: 'time',
  }]])
  await stop()
  assert.equal(stream.closed, true)
  assert.equal(stream.listenerCount('change'), 0)
})

test('reports publish errors and ignores incomplete change documents', async () => {
  const stream = new EventEmitter()
  stream.close = async () => {}
  const errors = []
  const stop = startMessageChangeStream({
    MessageModel: { watch: () => stream },
    pusher: { trigger: async () => { throw new Error('offline') } },
    onError: (error) => errors.push(error.message),
  })
  stream.emit('change', { fullDocument: {} })
  stream.emit('change', { fullDocument: { _id: 'id', roomId: 'room' } })
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(errors, ['offline'])
  await stop()
})

test('the pipeline is scoped to inserts in the whitelisted rooms only', () => {
  const stream = new EventEmitter()
  stream.close = async () => {}
  let pipeline
  startMessageChangeStream({ MessageModel: { watch: (value) => { pipeline = value; return stream } }, pusher: { trigger: async () => {} } })
  assert.equal(pipeline.length, 1)
  assert.deepEqual(Object.keys(pipeline[0]), ['$match'])
  assert.equal(pipeline[0].$match.operationType, 'insert')
  assert.deepEqual(pipeline[0].$match['fullDocument.roomId'].$in, ROOM_IDS)
  assert.deepEqual(Object.keys(pipeline[0].$match).toSorted(), ['fullDocument.roomId', 'operationType'])
})

// ---- Recovery after stream errors ----

function recoveryHarness(options = {}) {
  const opened = []
  const timers = { delays: [], pending: new Map(), cleared: [], nextHandle: 1 }
  const setTimer = (callback, delay) => {
    const handle = timers.nextHandle++
    timers.delays.push(delay)
    timers.pending.set(handle, callback)
    return handle
  }
  const clearTimer = (handle) => { timers.cleared.push(handle); timers.pending.delete(handle) }
  const fireRetry = () => {
    const [handle, callback] = [...timers.pending.entries()].at(-1)
    timers.pending.delete(handle)
    callback()
  }
  const errors = []
  const published = []
  const stop = startMessageChangeStream({
    MessageModel: {
      watch: (pipeline, watchOptions) => {
        if (options.watchThrows?.(opened.length)) { opened.push({ pipeline, watchOptions, stream: null }); throw new Error('watch failed') }
        const stream = new EventEmitter()
        stream.closed = 0
        stream.close = async () => { stream.closed += 1 }
        opened.push({ pipeline, watchOptions, stream })
        return stream
      },
    },
    pusher: { trigger: async (...args) => published.push(args) },
    onError: (error) => errors.push(error.message),
    setTimer,
    clearTimer,
    ...options.stream,
  })
  const current = () => opened.at(-1).stream
  const fail = (message = 'stream failed') => current().emit('error', new Error(message))
  const change = (id, roomId = 'appeals') => current().emit('change', {
    _id: { _data: id }, operationType: 'insert',
    fullDocument: { _id: { toString: () => `doc-${id}` }, roomId, text: 't', senderUid: 'u', senderName: 'n', role: 'member', createdAt: 'c' },
  })
  return { opened, timers, errors, published, stop, current, fail, change, fireRetry }
}

test('the first connection has no resume token', () => {
  const { opened } = recoveryHarness()
  assert.equal(opened.length, 1)
  assert.deepEqual(opened[0].watchOptions, { fullDocument: 'default' })
})

test('after an error it waits 1000, 2000 and 4000 ms before reopening', () => {
  const { timers, opened, fail, fireRetry } = recoveryHarness()
  fail(); assert.deepEqual(timers.delays, [1000]); assert.equal(opened.length, 1)
  fireRetry(); assert.equal(opened.length, 2)
  fail(); assert.deepEqual(timers.delays, [1000, 2000])
  fireRetry()
  fail(); assert.deepEqual(timers.delays, [1000, 2000, 4000])
})

test('the delay is capped at 30000 ms', () => {
  const { timers, fail, fireRetry } = recoveryHarness()
  for (let attempt = 0; attempt < 7; attempt += 1) { fail(); if (attempt < 6) fireRetry() }
  assert.deepEqual(timers.delays, [1000, 2000, 4000, 8000, 16000, 30000, 30000])
})

test('the failed stream is closed and its listeners removed before the retry', () => {
  const { opened, fail, current, fireRetry } = recoveryHarness()
  const first = current()
  fail()
  assert.equal(first.closed, 1)
  assert.equal(first.listenerCount('change'), 0)
  fireRetry()
  assert.notEqual(opened[1].stream, first)
})

test('the retry resumes after the last change seen, not from the start', () => {
  const { opened, change, fail, fireRetry } = recoveryHarness()
  change('token-1')
  change('token-2')
  fail()
  fireRetry()
  assert.deepEqual(opened[1].watchOptions, { fullDocument: 'default', resumeAfter: { _data: 'token-2' } })
  assert.deepEqual(opened[1].pipeline, opened[0].pipeline)
})

test('without any change yet, a retry reopens without resumeAfter', () => {
  const { opened, fail, fireRetry } = recoveryHarness()
  fail()
  fireRetry()
  assert.deepEqual(opened[1].watchOptions, { fullDocument: 'default' })
})

test('the attempt counter resets after a successful change', () => {
  const { timers, fail, fireRetry, change } = recoveryHarness()
  fail(); fireRetry()
  fail(); fireRetry()
  change('token-1')
  fail()
  assert.deepEqual(timers.delays, [1000, 2000, 1000])
})

test('consecutive failures without a change keep growing the delay across reconnects', () => {
  const { timers, fail, fireRetry } = recoveryHarness()
  fail(); fireRetry(); fail(); fireRetry(); fail()
  assert.deepEqual(timers.delays, [1000, 2000, 4000])
})

test('after 8 consecutive failures it reports once more and stops retrying', () => {
  const { opened, timers, errors, fail, fireRetry } = recoveryHarness()
  for (let failure = 1; failure <= 8; failure += 1) { fail(`failure ${failure}`); if (failure < 8) fireRetry() }
  assert.equal(opened.length, 8)
  assert.equal(timers.delays.length, 7)
  assert.equal(timers.pending.size, 0)
  assert.equal(errors.length, 9)
  assert.deepEqual(errors.slice(0, 8), Array.from({ length: 8 }, (_, index) => `failure ${index + 1}`))
  assert.match(errors[8], /stopped after 8 consecutive failures/i)
})

test('every stream error is reported to onError', () => {
  const { errors, fail, fireRetry } = recoveryHarness()
  fail('first'); fireRetry(); fail('second')
  assert.deepEqual(errors, ['first', 'second'])
})

test('stop() cancels a pending retry, and a stale timer callback does nothing', async () => {
  const { opened, timers, stop, fail } = recoveryHarness()
  fail()
  const [[handle, callback]] = [...timers.pending.entries()]
  await stop()
  assert.deepEqual(timers.cleared, [handle])
  callback()
  assert.equal(opened.length, 1)
})

test('stop() closes the live stream and removes its listeners', async () => {
  const { stop, current } = recoveryHarness()
  const stream = current()
  await stop()
  assert.equal(stream.closed, 1)
  assert.equal(stream.listenerCount('change'), 0)
})

test('a late error from a stopped or replaced stream neither throws nor is reported', async () => {
  const { stop, current, errors, fail, fireRetry } = recoveryHarness()
  const replaced = current()
  fail()
  fireRetry()
  const reportedBefore = errors.length
  assert.doesNotThrow(() => replaced.emit('error', new Error('late')))
  const live = current()
  await stop()
  assert.doesNotThrow(() => live.emit('error', new Error('late after stop')))
  assert.equal(errors.length, reportedBefore)
})

test('events from a replaced stream are ignored', () => {
  const { opened, published, fail, fireRetry, current } = recoveryHarness()
  const first = current()
  fail()
  fireRetry()
  first.emit('error', new Error('late error from the old stream'))
  assert.equal(opened.length, 2)
  assert.equal(published.length, 0)
})

test('a reconnect keeps broadcasting to room-{roomId}', async () => {
  const { published, fail, fireRetry, change } = recoveryHarness()
  fail(); fireRetry()
  change('token-1', 'hen-ho')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(published.length, 1)
  assert.equal(published[0][0], 'room-hen-ho')
})

test('a watch call that throws during a retry counts as a failure and is retried', () => {
  const { timers, opened, errors, fail, fireRetry } = recoveryHarness({ watchThrows: (opens) => opens === 1 })
  fail(); fireRetry()
  assert.equal(opened.length, 2)
  assert.deepEqual(timers.delays, [1000, 2000])
  assert.ok(errors.includes('watch failed'))
  fireRetry()
  assert.equal(opened.length, 3)
})

test('delays and the failure limit can be configured', () => {
  const { timers, errors, fail, fireRetry } = recoveryHarness({ stream: { baseDelayMs: 10, maxDelayMs: 25, maxFailures: 3 } })
  fail(); fireRetry(); fail(); fireRetry(); fail()
  assert.deepEqual(timers.delays, [10, 20])
  assert.match(errors.at(-1), /stopped after 3 consecutive failures/i)
})
