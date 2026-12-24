import type { NextFunction, Request, Response } from 'express'
import type { Limiter } from '../lib/rateLimit.ts'

export interface RateLimitSignOptions {
  limiter: Limiter
}

/**
 * Runs after `verifyFirebaseToken` on `POST /api/v2/media/sign` and limits it per `uid`.
 * Over the limit: 429 with `Retry-After`. If the counter store fails the request goes on:
 * signing stays available while Redis is down, and only the error type is logged.
 */
export function createRateLimitSign({ limiter }: RateLimitSignOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const uid = req.user?.uid
    if (uid === undefined) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    let result
    try {
      result = await limiter.consume(uid)
    } catch (error) {
      console.error('Rate limiter unavailable:', error instanceof Error ? error.name : typeof error)
      next()
      return
    }
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds))
      res.status(429).json({ error: 'Too many requests' })
      return
    }
    next()
  }
}
