import type { NextFunction, Request, Response } from 'express'
import type { Rbac, RoleName } from '../lib/rbac.ts'

declare module 'express-serve-static-core' {
  interface Request {
    /** The PostgreSQL `users.id` of the caller, set by `requireRole`. */
    appUserId?: string
  }
}

export interface RequireRoleOptions {
  /** Undefined when `DATABASE_URL` is not set: the guarded routes answer 503 (invariant 5). */
  rbac: Rbac | undefined
  role: RoleName
}

/**
 * Runs after `verifyFirebaseToken`. No verified user: 401. No database: 503. The user is
 * upserted on each request; without the role: 403; with it, `next()` once.
 */
export function createRequireRole({ rbac, role }: RequireRoleOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const user = req.user
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    if (!rbac) {
      res.status(503).json({ error: 'Moderation is not available' })
      return
    }
    try {
      const { id } = await rbac.ensureUser(user.uid, user.name ?? '')
      if (!(await rbac.hasRole(user.uid, role))) {
        res.status(403).json({ error: 'Forbidden' })
        return
      }
      req.appUserId = id
    } catch (error) {
      next(error)
      return
    }
    next()
  }
}
