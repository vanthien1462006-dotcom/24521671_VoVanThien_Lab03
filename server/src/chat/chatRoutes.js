import { Router } from 'express'
import { Message } from './Message.js'
import { isAllowedRoom } from './rooms.js'
import { verifyFirebaseToken } from '../middleware/verifyFirebaseToken.js'

export function createChatRouter({ MessageModel = Message, verifyToken = verifyFirebaseToken } = {}) {
  const router = Router()

  router.post('/messages', verifyToken, async (request, response, next) => {
    try {
      const roomId = typeof request.body?.roomId === 'string' ? request.body.roomId.trim().toLowerCase() : ''
      const text = typeof request.body?.text === 'string' ? request.body.text.trim() : ''
      // Only the whitelisted rooms exist; anything else is refused before the database is touched.
      if (!isAllowedRoom(roomId) || text.length < 1 || text.length > 2000) {
        return response.status(400).json({ error: 'A valid roomId and message text are required' })
      }
      const senderName = String(request.user.name || request.user.email || 'Member').trim().slice(0, 80)
      const message = await MessageModel.create({
        roomId,
        senderUid: request.user.uid,
        senderName: senderName || 'Member',
        role: 'member',
        text,
      })
      return response.status(201).json(message)
    } catch (error) {
      return next(error)
    }
  })

  return router
}
