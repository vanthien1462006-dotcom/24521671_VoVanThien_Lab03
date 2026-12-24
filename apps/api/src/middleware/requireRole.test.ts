import type { NextFunction, Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import type { Rbac } from '../lib/rbac.ts'
import { createRequireRole } from './requireRole.ts'

function fakeRbac(moderators: string[] = []) {
  const ensureUser = vi.fn<Rbac['ensureUser']>((uid) => Promise.resolve({ id: `db-${uid}` }))
  const hasRole = vi.fn<Rbac['hasRole']>((uid) => Promise.resolve(moderators.includes(uid)))
  const rolesOf = vi.fn<Rbac['rolesOf']>(() => Promise.resolve([]))
  return { rbac: { ensureUser, hasRole, rolesOf } satisfies Rbac, ensureUser, hasRole }
}

function call(handler: ReturnType<typeof createRequireRole>, user?: Request['user']) {
  const req = { user } as Request
  const json = vi.fn()
  const res = { status: vi.fn(() => ({ json })) } as unknown as Response
  const next = vi.fn<(error?: unknown) => void>()
  return { req, res, json, next, done: Promise.resolve(handler(req, res, next as NextFunction)) }
}

describe('createRequireRole', () => {
  it('answers 401 without a verified user and never reaches the database', async () => {
    const { rbac, ensureUser } = fakeRbac()
    const { res, json, next, done } = call(createRequireRole({ rbac, role: 'moderator' }))
    await done
    expect(res.status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'Unauthorized' })
    expect(next).not.toHaveBeenCalled()
    expect(ensureUser).not.toHaveBeenCalled()
  })

  it('answers 403 for a verified user without the role', async () => {
    const { rbac } = fakeRbac()
    const { res, json, next, done } = call(createRequireRole({ rbac, role: 'moderator' }), { uid: 'uid-1', name: 'One' })
    await done
    expect(res.status).toHaveBeenCalledWith(403)
    expect(json).toHaveBeenCalledWith({ error: 'Forbidden' })
    expect(next).not.toHaveBeenCalled()
  })

  it('upserts the user, calls next once with the role, and keeps the database user id', async () => {
    const { rbac, ensureUser, hasRole } = fakeRbac(['uid-mod'])
    const { req, next, done } = call(createRequireRole({ rbac, role: 'moderator' }), { uid: 'uid-mod', name: 'Mod' })
    await done
    expect(ensureUser).toHaveBeenCalledWith('uid-mod', 'Mod')
    expect(hasRole).toHaveBeenCalledWith('uid-mod', 'moderator')
    expect(next).toHaveBeenCalledTimes(1)
    expect(next).toHaveBeenCalledWith()
    expect(req.appUserId).toBe('db-uid-mod')
  })

  it('answers 503 when PostgreSQL is not configured', async () => {
    const { res, next, done } = call(createRequireRole({ rbac: undefined, role: 'moderator' }), { uid: 'uid-1', name: 'One' })
    await done
    expect(res.status).toHaveBeenCalledWith(503)
    expect(next).not.toHaveBeenCalled()
  })

  it('passes a database failure to the error handler', async () => {
    const { rbac, hasRole } = fakeRbac()
    const failure = new Error('connection refused')
    hasRole.mockRejectedValueOnce(failure)
    const { next, done } = call(createRequireRole({ rbac, role: 'moderator' }), { uid: 'uid-1', name: 'One' })
    await done
    expect(next).toHaveBeenCalledWith(failure)
  })
})
