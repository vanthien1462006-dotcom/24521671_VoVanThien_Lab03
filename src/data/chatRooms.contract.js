/**
 * Contract for Homework 3: two-room chat, a resilient Change Stream and deployment support.
 * Types only; no runtime logic. The room list lives in exactly two places: `src/data/chatRooms.js` on the
 * client and `server/src/chat/rooms.js` on the server.
 */

/** @typedef {'appeals' | 'hen-ho'} ChatRoomId */

/**
 * `appeals` is "Community Appeal Hub" and `hen-ho` is "Hen Ho Nhung Khong Yeu". Room labels are names only;
 * they carry no claim about any real person or event.
 * @typedef {Object} ChatRoom
 * @property {ChatRoomId} id Lowercase slug; matches the server whitelist exactly.
 * @property {string} label Display name.
 */

/**
 * `RoomDrawer` renders a toggle `<button aria-expanded aria-controls>` and a `<nav>` list. Below 600px of
 * container width the list is hidden until the toggle is open; at 600px or wider it is always visible.
 * The open flag is local state of the drawer.
 * @typedef {Object} RoomDrawerProps
 * @property {ReadonlyArray<ChatRoom>} rooms
 * @property {ChatRoomId} activeRoom Marked with `aria-current="true"`.
 * @property {(roomId: ChatRoomId) => void} onSelect
 */

/**
 * Options of the Change Stream recovery. On a stream error the stream is closed, the next attempt waits
 * `min(maxDelayMs, baseDelayMs * 2 ** attempt)` milliseconds and then reopens with `resumeAfter` set to the
 * last seen `change._id`. After `maxFailures` consecutive failures `onError` is called and the stream stops.
 * The attempt counter resets after a successful change. Timers are injected so tests need no real delay.
 * @typedef {Object} ChangeStreamRetryOptions
 * @property {number} [baseDelayMs] Default 1000.
 * @property {number} [maxDelayMs] Default 30000.
 * @property {number} [maxFailures] Default 8.
 * @property {(callback: () => void, delayMs: number) => unknown} [setTimer] Default `setTimeout`.
 * @property {(handle: unknown) => void} [clearTimer] Default `clearTimeout`.
 */

/**
 * The pipeline passed to `Model.watch`: inserts only, and only for whitelisted rooms.
 * @typedef {Object} ChangeStreamMatchStage
 * @property {{ operationType: 'insert', 'fullDocument.roomId': { $in: ChatRoomId[] } }} $match
 */

/**
 * `GET /api/health` answers 200 `{ status: 'ok' }` without touching the database.
 * @typedef {Object} HealthResponse
 * @property {'ok'} status
 */

/**
 * Server environment read at start-up. `TRUST_PROXY` is a number of proxy hops; a value that is not a
 * non-negative integer is ignored. Secrets come only from the host, never from the repository.
 * @typedef {Object} ServerDeploymentEnv
 * @property {string} CLIENT_ORIGIN The one browser origin allowed by CORS.
 * @property {string} [TRUST_PROXY]
 * @property {string} [PORT]
 */

/**
 * A chat message as shown in the UI. A message is "own" when `senderUid` equals the signed-in user's uid;
 * that is derived while rendering and is never stored.
 * @typedef {Object} ChatBubbleMessage
 * @property {string} _id
 * @property {string} senderUid
 * @property {string} [senderName]
 * @property {string} text
 * @property {string} [createdAt]
 */

export {}
