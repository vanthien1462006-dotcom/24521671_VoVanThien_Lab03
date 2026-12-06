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
