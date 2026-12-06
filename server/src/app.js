import cors from 'cors'
import express from 'express'
import { createReelRouter } from './reels/reelRoutes.js'
import { createChatRouter } from './chat/chatRoutes.js'

/**
 * Reads TRUST_PROXY as a number of proxy hops. Only a plain non-negative integer is accepted; anything
 * else (booleans, addresses, negatives, decimals, padding) returns undefined so the setting is ignored.
 * @param {unknown} value
 * @returns {number | undefined}
 */
export function parseTrustProxy(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined
  const hops = Number(value)
  return Number.isSafeInteger(hops) ? hops : undefined
}

export function createApp({ ReelModel, trustProxy = process.env.TRUST_PROXY } = {}) {
  const app = express()
  app.disable('x-powered-by')
  // Behind a hosting proxy the client address comes from X-Forwarded-For, but only for the stated hops.
  const hops = parseTrustProxy(trustProxy)
  if (hops !== undefined) app.set('trust proxy', hops)
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
  app.use(express.json({ limit: '16kb' }))
  // Liveness probe for the host: no token, no database, nothing but a fixed answer.
  app.get('/api/health', (_request, response) => { response.json({ status: 'ok' }) })
  app.use('/api/v2/reels', createReelRouter({ ReelModel }))
  app.use('/api/v2/chat', createChatRouter())
  app.use((error, _request, response, _next) => {
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500
    response.status(status).json({ error: status === 500 ? 'Internal server error' : error.message })
  })
  return app
}
