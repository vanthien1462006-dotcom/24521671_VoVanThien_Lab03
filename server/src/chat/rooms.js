/**
 * The only chat rooms the server accepts. The client keeps its own copy in `src/data/chatRooms.js`;
 * these two lists are the only places rooms are defined.
 * @type {ReadonlyArray<import('../../../src/data/chatRooms.contract.js').ChatRoomId>}
 */
export const ROOM_IDS = Object.freeze(['appeals', 'hen-ho'])

/**
 * Exact, case-sensitive membership test. Callers trim and lowercase first; anything that is not one of
 * the two room strings is refused, including inherited object keys and non-strings.
 * @param {unknown} roomId
 * @returns {boolean}
 */
export function isAllowedRoom(roomId) {
  return typeof roomId === 'string' && ROOM_IDS.includes(roomId)
}
