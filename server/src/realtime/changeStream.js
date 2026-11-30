import { Message } from '../chat/Message.js'

export function startMessageChangeStream({ MessageModel = Message, pusher, onError = () => {} }) {
  const stream = MessageModel.watch([{ $match: { operationType: 'insert' } }], { fullDocument: 'default' })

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
