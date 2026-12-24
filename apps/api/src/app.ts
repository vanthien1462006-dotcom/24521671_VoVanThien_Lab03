import cors from 'cors'
import express from 'express'
import type { Express } from 'express'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts'
import { securityHeaders } from './middleware/securityHeaders.ts'

const JSON_BODY_LIMIT = '16kb'

export interface AppOptions {
  /** The single browser origin CORS allows, with no trailing slash. Without it no CORS header is sent. */
  clientOrigin?: string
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
  const { clientOrigin } = options
  if (clientOrigin !== undefined) {
    // A function, not a string: a string makes the package send the allowed origin to every caller.
    app.use(cors({ origin: (origin, callback) => callback(null, origin === clientOrigin) }))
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
