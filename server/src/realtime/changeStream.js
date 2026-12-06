import { Message } from '../chat/Message.js'
import { ROOM_IDS } from '../chat/rooms.js'

// Inserts only, and only in whitelisted rooms, so the stream never carries other traffic.
const MESSAGE_PIPELINE = Object.freeze([
  Object.freeze({ $match: { operationType: 'insert', 'fullDocument.roomId': { $in: [...ROOM_IDS] } } }),
])

export function startMessageChangeStream({ MessageModel = Message, pusher, onError = () => {} }) {
  const stream = MessageModel.watch(structuredClone(MESSAGE_PIPELINE), { fullDocument: 'default' })

  const handleChange = async (change) => {
    const doc = change.fullDocument
    if (!doc?._id || !doc.roomId) return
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

  stream.on('change', handleChange)
  stream.on('error', onError)

  return async function stopMessageChangeStream() {
    stream.removeListener('change', handleChange)
    stream.removeListener('error', onError)
    await stream.close()
  }
}
