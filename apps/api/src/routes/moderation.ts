import { Router } from 'express'
import type { Request, RequestHandler, Response } from 'express'
import * as z from 'zod/v4'
import type { ModerationAudit } from '../lib/moderationAudit.ts'
import type { Rbac } from '../lib/rbac.ts'
import { createRequireRole } from '../middleware/requireRole.ts'
import { PostModel } from '../models/Post.ts'

/** The MongoDB side of moderation. Tests inject a fake; production uses the Mongoose model. */
export interface ModerationPostsRepository {
  exists(postId: string): Promise<boolean>
  /** Rejects when the update did not reach the post. */
  setVerified(postId: string, verified: boolean): Promise<void>
}

export function createMongoModerationPostsRepository(model: typeof PostModel = PostModel): ModerationPostsRepository {
  return {
    async exists(postId) {
      return (await model.exists({ _id: postId })) !== null
    },
    async setVerified(postId, verified) {
      const result = await model.updateOne({ _id: postId }, { $set: { moderatorVerified: verified } })
      if (result.matchedCount !== 1) {
        throw new Error('The post was not updated')
      }
    },
  }
}

const OBJECT_ID = /^[0-9a-f]{24}$/i

const VerifyBodySchema = z.strictObject({ reason: z.string().trim().min(1).max(500).optional() })

export interface ModerationRouterOptions {
  verifyToken: RequestHandler
  /** Undefined without `DATABASE_URL`: these routes answer 503 (invariant 5). */
  rbac: Rbac | undefined
  audit: ModerationAudit | undefined
  posts: ModerationPostsRepository
}

const UNAVAILABLE = { error: 'Moderation is not available' }

export function createModerationRouter({ verifyToken, rbac, audit, posts }: ModerationRouterOptions): Router {
  const router = Router()
  const requireModerator = createRequireRole({ rbac, role: 'moderator' })

  function setVerification(verified: boolean) {
    return async (req: Request, res: Response): Promise<void> => {
      if (!audit) {
        res.status(503).json(UNAVAILABLE)
        return
      }
      const { reason } = VerifyBodySchema.parse(req.body ?? {})
      const postId = String(req.params.id)
      const actorUserId = req.appUserId
      if (actorUserId === undefined) {
        res.status(401).json({ error: 'Unauthorized' })
        return
      }
      if (!OBJECT_ID.test(postId) || !(await posts.exists(postId))) {
        res.status(404).json({ error: 'Not found' })
        return
      }
      // Invariant 2: the audit row is written before the change it records.
      await audit.append({
        actorUserId,
        targetId: postId,
        action: verified ? 'post_verify' : 'post_unverify',
        ...(reason === undefined ? {} : { reason }),
      })
      try {
        await posts.setVerified(postId, verified)
      } catch (error) {
        // The log already says the change happened; record that it did not.
        try {
          await audit.append({
            actorUserId,
            targetId: postId,
            action: 'post_verify_reverted',
            reason: verified ? 'verify failed in MongoDB' : 'unverify failed in MongoDB',
          })
        } catch (auditError) {
          console.error('Audit revert row failed:', auditError instanceof Error ? auditError.name : typeof auditError)
        }
        throw error
      }
      res.json({ _id: postId, moderatorVerified: verified })
    }
  }

  router.post('/api/v2/posts/:id/verify', verifyToken, requireModerator, setVerification(true))
  router.delete('/api/v2/posts/:id/verify', verifyToken, requireModerator, setVerification(false))

  router.get('/api/v2/users/me', verifyToken, async (req, res) => {
    const user = req.user
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    if (!rbac) {
      res.status(503).json(UNAVAILABLE)
      return
    }
    await rbac.ensureUser(user.uid, user.name ?? '')
    res.json({ roles: await rbac.rolesOf(user.uid) })
  })

  return router
}
