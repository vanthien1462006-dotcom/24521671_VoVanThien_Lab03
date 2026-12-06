import { Message } from '../chat/Message.js'
import { ROOM_IDS } from '../chat/rooms.js'

/** @typedef {import('../../../src/data/chatRooms.contract.js').ChangeStreamRetryOptions} ChangeStreamRetryOptions */

// Inserts only, and only in whitelisted rooms, so the stream never carries other traffic.
const MESSAGE_PIPELINE = Object.freeze([
  Object.freeze({ $match: { operationType: 'insert', 'fullDocument.roomId': { $in: [...ROOM_IDS] } } }),
])

/**
 * Delay before reconnect number `attempt` (0 for the first failure): doubles each time up to a cap.
 * @param {number} attempt
 * @param {number} baseDelayMs
 * @param {number} maxDelayMs
 */
export function computeBackoffDelay(attempt, baseDelayMs = 1000, maxDelayMs = 30000) {
  return Math.min(maxDelayMs, baseDelayMs * 2 ** attempt)
}

/**
 * Publishes every new message to its room's Pusher channel. When the stream fails it closes it, waits with
 * exponential backoff and reopens it with `resumeAfter` set to the last change seen, so no message is
 * skipped. After `maxFailures` consecutive failures it reports once more and stops. The counter resets as
 * soon as a change arrives. `stop()` cancels a pending retry and closes the stream.
 * @param {{ MessageModel?: any, pusher: { trigger: (channel: string, event: string, payload: object) => Promise<unknown> }, onError?: (error: Error) => void } & ChangeStreamRetryOptions} options
 * @returns {() => Promise<void>}
 */
export function startMessageChangeStream({
  MessageModel = Message,
  pusher,
  onError = () => {},
  baseDelayMs = 1000,
  maxDelayMs = 30000,
  maxFailures = 8,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  let stream = null
  let resumeToken
  let failures = 0
  let retryHandle = null
  let stopped = false

  const publish = async (doc) => {
    try {
      await pusher.trigger(`room-${doc.roomId}`, 'chat-message', {
        _id: doc._id.toString(),
        roomId: doc.roomId,
        text: doc.text,
        senderUid: doc.senderUid,
        senderName: doc.senderName,
        role: doc.role,
        createdAt: doc.createdAt,
      })
    } catch (error) {
      onError(error)
    }
  }

  // A closing stream can still emit a late error, and an 'error' event with no listener throws. So the
  // listeners are swapped for one that swallows it instead of being removed.
  function detach(target, handlers) {
    target.removeListener('change', handlers.onChange)
    target.removeListener('error', handlers.onStreamError)
    target.on('error', () => {})
  }

  function open() {
    const options = { fullDocument: 'default' }
    if (resumeToken !== undefined) options.resumeAfter = resumeToken

    let current
    try {
      current = MessageModel.watch(structuredClone(MESSAGE_PIPELINE), options)
    } catch (error) {
      handleFailure(error, null, null)
      return
    }

    const handlers = {
      onChange: async (change) => {
        if (stream !== current) return
        failures = 0
        if (change._id !== undefined) resumeToken = change._id
        const doc = change.fullDocument
        if (!doc?._id || !doc.roomId) return
        await publish(doc)
      },
      onStreamError: (error) => {
        if (stream !== current) return
        handleFailure(error, current, handlers)
      },
    }
    stream = current
    current.on('change', handlers.onChange)
    current.on('error', handlers.onStreamError)
  }

  function handleFailure(error, failedStream, handlers) {
    if (stopped) return
    if (failedStream) {
      stream = null
      detach(failedStream, handlers)
      // Closing a broken stream may fail too; the original error is the one that matters.
      Promise.resolve(failedStream.close()).catch(() => {})
    }
    onError(error)
    failures += 1
    if (failures >= maxFailures) {
      stopped = true
      onError(new Error(`Change Stream stopped after ${maxFailures} consecutive failures`, { cause: error }))
      return
    }
    const delay = computeBackoffDelay(failures - 1, baseDelayMs, maxDelayMs)
    retryHandle = setTimer(() => {
      retryHandle = null
      if (!stopped) open()
    }, delay)
  }

  open()

  return async function stopMessageChangeStream() {
    stopped = true
    if (retryHandle !== null) {
      clearTimer(retryHandle)
      retryHandle = null
    }
    const live = stream
    stream = null
    if (live) {
      live.removeAllListeners('change')
      live.removeAllListeners('error')
      live.on('error', () => {})
      await live.close()
    }
  }
}
