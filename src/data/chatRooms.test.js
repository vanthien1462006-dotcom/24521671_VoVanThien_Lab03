import test from 'node:test'
import assert from 'node:assert/strict'
import { CHAT_ROOMS, CHAT_ROOM_IDS, DEFAULT_CHAT_ROOM_ID, isChatRoomId } from './chatRooms.js'
import { ROOM_IDS as SERVER_ROOM_IDS } from '../../server/src/chat/rooms.js'

test('there are exactly two rooms with these ids and labels', () => {
  assert.deepEqual(CHAT_ROOMS, [
    { id: 'appeals', label: 'Community Appeal Hub' },
    { id: 'hen-ho', label: 'Hen Ho Nhung Khong Yeu' },
  ])
})

test('the list and each room are frozen', () => {
  assert.ok(Object.isFrozen(CHAT_ROOMS))
  for (const room of CHAT_ROOMS) assert.ok(Object.isFrozen(room))
  assert.ok(Object.isFrozen(CHAT_ROOM_IDS))
})

test('the ids are derived from the rooms, in the same order', () => {
  assert.deepEqual([...CHAT_ROOM_IDS], CHAT_ROOMS.map((room) => room.id))
})

test('the client list and the server whitelist agree exactly', () => {
  assert.deepEqual([...CHAT_ROOM_IDS], [...SERVER_ROOM_IDS])
})

test('the default room is appeals and is one of the rooms', () => {
  assert.equal(DEFAULT_CHAT_ROOM_ID, 'appeals')
  assert.ok(CHAT_ROOM_IDS.includes(DEFAULT_CHAT_ROOM_ID))
})

test('isChatRoomId is exact and rejects everything else', () => {
  assert.equal(isChatRoomId('appeals'), true)
  assert.equal(isChatRoomId('hen-ho'), true)
  for (const value of ['telemetry', 'general', 'Appeals', ' hen-ho', '', undefined, null, 1, {}, ['appeals'], '__proto__']) {
    assert.equal(isChatRoomId(value), false, String(value))
  }
})

test('labels are plain names: no markup and no control characters', () => {
  for (const { label } of CHAT_ROOMS) {
    assert.match(label, /^[A-Za-z ]+$/)
  }
})
