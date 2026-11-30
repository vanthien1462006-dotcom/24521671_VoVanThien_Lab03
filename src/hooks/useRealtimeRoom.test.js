import test from 'node:test'
import assert from 'node:assert/strict'
import { connectRealtimeRoom } from './useRealtimeRoom.js'

test('connects once, dispatches incoming messages and cleans every subscription', () => {
  const calls = []
  const handlers = new Map()
  const channel = {
    bind: (event, handler) => { calls.push(['bind', event]); handlers.set(event, handler) },
    unbind: (event, handler) => { calls.push(['unbind', event, handlers.get(event) === handler]) },
  }
  const client = {
    subscribe: (name) => { calls.push(['subscribe', name]); return channel },
    unsubscribe: (name) => calls.push(['unsubscribe', name]),
    disconnect: () => calls.push(['disconnect']),
  }
  const dispatches = []
  const cleanup = connectRealtimeRoom({ roomId: 'appeals', dispatch: (action) => dispatches.push(action), key: 'public-key', cluster: 'eu', createClient: (key, options) => {
    calls.push(['client', key, options.cluster, options.forceTLS]); return client
  } })

  handlers.get('chat-message')({ _id: 'm-1', text: 'Hello' })
  cleanup()
  assert.deepEqual(dispatches, [{ type: 'APPEND_MESSAGE', message: { _id: 'm-1', text: 'Hello' } }])
  assert.deepEqual(calls, [
    ['client', 'public-key', 'eu', true], ['subscribe', 'room-appeals'], ['bind', 'chat-message'],
    ['unbind', 'chat-message', true], ['unsubscribe', 'room-appeals'], ['disconnect'],
  ])
})

test('does not create a connection without public configuration', () => {
  let created = false
  const cleanup = connectRealtimeRoom({ roomId: 'general', dispatch() {}, key: '', cluster: 'eu', createClient: () => { created = true } })
  cleanup()
  assert.equal(created, false)
})
