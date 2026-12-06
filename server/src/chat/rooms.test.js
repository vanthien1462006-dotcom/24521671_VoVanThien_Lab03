import test from 'node:test'
import assert from 'node:assert/strict'
import { ROOM_IDS, isAllowedRoom } from './rooms.js'

test('the whitelist is exactly appeals and hen-ho, and it is frozen', () => {
  assert.deepEqual([...ROOM_IDS], ['appeals', 'hen-ho'])
  assert.ok(Object.isFrozen(ROOM_IDS))
})

test('allows the two rooms', () => {
  assert.equal(isAllowedRoom('appeals'), true)
  assert.equal(isAllowedRoom('hen-ho'), true)
})

test('rejects the old Lab 5 rooms', () => {
  assert.equal(isAllowedRoom('telemetry'), false)
  assert.equal(isAllowedRoom('general'), false)
})

test('is exact and case-sensitive: callers normalise first', () => {
  for (const value of ['Appeals', 'APPEALS', 'Hen-Ho', 'hen-ho ', ' appeals', 'appeals\n', 'hen_ho', 'henho', 'appeal', 'appeals-2']) {
    assert.equal(isAllowedRoom(value), false, JSON.stringify(value))
  }
})

test('rejects empty values and anything that is not a string', () => {
  for (const value of ['', undefined, null, 0, 1, true, {}, [], ['appeals'], { toString: () => 'appeals' }, Symbol('appeals')]) {
    assert.equal(isAllowedRoom(value), false, String(typeof value))
  }
})

test('does not treat inherited object keys as rooms', () => {
  for (const value of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'length', '0', '1']) {
    assert.equal(isAllowedRoom(value), false, value)
  }
})
