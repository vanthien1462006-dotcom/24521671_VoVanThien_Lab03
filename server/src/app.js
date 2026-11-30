import cors from 'cors'
import express from 'express'
import { createReelRouter } from './reels/reelRoutes.js'
import { createChatRouter } from './chat/chatRoutes.js'

export function createApp({ ReelModel } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
  app.use(express.json({ limit: '16kb' }))
  app.use('/api/v2/reels', createReelRouter({ ReelModel }))
  app.use('/api/v2/chat', createChatRouter())
  app.use((error, _request, response, _next) => {
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500
    response.status(status).json({ error: status === 500 ? 'Internal server error' : error.message })
  })
  return app
}
