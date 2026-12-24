import cors from 'cors'
import express from 'express'
import type { Express } from 'express'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts'
import { securityHeaders } from './middleware/securityHeaders.ts'

const JSON_BODY_LIMIT = '16kb'

export interface AppOptions {
  /** Exact browser origins CORS allows. Without them no CORS header is sent; never a wildcard. */
  clientOrigins?: readonly string[]
  /** Number of reverse proxies in front of the API. Leave undefined when the API is reached directly. */
  trustProxy?: number
  /** Mounts routes before the 404 and error handlers. */
  registerRoutes?: (app: Express) => void
}

export function createApp(options: AppOptions = {}): Express {
  const app = express()

  app.disable('x-powered-by')
  app.use(securityHeaders())
  if (options.trustProxy !== undefined) {
    app.set('trust proxy', options.trustProxy)
  }
  const allowed = new Set(options.clientOrigins ?? [])
  if (allowed.size > 0) {
    // A function, not a string or array: the header goes only to a listed caller, and a missing Origin gets none.
    app.use(cors({ origin: (origin, callback) => callback(null, origin !== undefined && allowed.has(origin)) }))
  }
  app.use(express.json({ limit: JSON_BODY_LIMIT }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  options.registerRoutes?.(app)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
