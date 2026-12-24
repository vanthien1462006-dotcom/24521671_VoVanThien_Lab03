import type { NextFunction, Request, RequestHandler, Response } from 'express'

export interface AuthedUser {
  uid: string
  name: string | undefined
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthedUser
  }
}

/** Verifies a Firebase ID token. Production passes Firebase Admin's `verifyIdToken`; tests pass a fake. */
export type TokenVerifier = (token: string) => Promise<{ uid: string; name?: string }>

const UNAUTHORIZED = { error: 'Unauthorized' }

function readBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization
  if (typeof header !== 'string') {
    return undefined
  }
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header)
  return match?.[1]
}

/**
 * Express guard for write routes. A missing, malformed or invalid token gets 401
 * before anything else runs. The token itself is never logged.
 */
export function createVerifyFirebaseToken(verify: TokenVerifier): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const token = readBearerToken(req)
    if (token === undefined) {
      res.status(401).json(UNAUTHORIZED)
      return
    }
    try {
      const decoded = await verify(token)
      req.user = { uid: decoded.uid, name: decoded.name }
    } catch {
      res.status(401).json(UNAUTHORIZED)
      return
    }
    next()
  }
}
