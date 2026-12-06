/** @typedef {import('./chatRooms.contract.js').ChatRoom} ChatRoom */
/** @typedef {import('./chatRooms.contract.js').ChatRoomId} ChatRoomId */

/**
 * The only chat rooms the client offers. The server keeps its own whitelist in `server/src/chat/rooms.js`
 * (a test checks that the two agree). Labels are names only and make no claim about any real person.
 * @type {ReadonlyArray<ChatRoom>}
 */
export const CHAT_ROOMS = Object.freeze([
  Object.freeze({ id: 'appeals', label: 'Community Appeal Hub' }),
  Object.freeze({ id: 'hen-ho', label: 'Hen Ho Nhung Khong Yeu' }),
])

/** @type {ReadonlyArray<ChatRoomId>} */
export const CHAT_ROOM_IDS = Object.freeze(CHAT_ROOMS.map((room) => room.id))

/** @type {ChatRoomId} */
export const DEFAULT_CHAT_ROOM_ID = 'appeals'

/**
 * Exact, case-sensitive membership test.
 * @param {unknown} value
 * @returns {value is ChatRoomId}
 */
export function isChatRoomId(value) {
  return typeof value === 'string' && CHAT_ROOM_IDS.includes(/** @type {ChatRoomId} */ (value))
}
