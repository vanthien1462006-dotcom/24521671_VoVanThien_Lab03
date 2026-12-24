import { Router } from 'express'
import type { RequestHandler } from 'express'
import { signUpload } from '../lib/cloudinarySign.ts'
import type { CloudinarySigningConfig } from '../lib/cloudinarySign.ts'
import { SignRequestSchema } from '../lib/mediaSchemas.ts'

export interface MediaRouterOptions {
  verifyToken: RequestHandler
  signing: CloudinarySigningConfig
  /** Runs after the token check (Bonus 2 rate limit); none means no limit. */
  signLimiter?: RequestHandler
}

const passThrough: RequestHandler = (_req, _res, next) => next()

export function createMediaRouter({ verifyToken, signing, signLimiter = passThrough }: MediaRouterOptions): Router {
  const router = Router()

  // The guard runs first, so an unauthenticated caller learns nothing about the validation rules.
  router.post('/api/v2/media/sign', verifyToken, signLimiter, (req, res) => {
    SignRequestSchema.parse(req.body)
    res.json(signUpload(signing))
  })

  return router
}
