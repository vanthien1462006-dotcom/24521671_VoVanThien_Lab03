import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import type { AuditEntry, ModerationAudit } from '../lib/moderationAudit.ts'
import type { Rbac } from '../lib/rbac.ts'
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.ts'
import { createModerationRouter } from './moderation.ts'
import type { ModerationPostsRepository } from './moderation.ts'

const POST_ID = '6650f0c2a1b2c3d4e5f60718'
const MISSING_ID = '6650f0c2a1b2c3d4e5f60799'

function setup(options: { database?: boolean; setVerifiedFails?: boolean } = {}) {
  const events: string[] = []
  const entries: AuditEntry[] = []
  const rbac: Rbac = {
    ensureUser: vi.fn((uid: string) => Promise.resolve({ id: `db-${uid}` })),
    hasRole: vi.fn((uid: string) => Promise.resolve(uid === 'uid-mod')),
    rolesOf: vi.fn((uid: string) => Promise.resolve(uid === 'uid-mod' ? (['member', 'moderator'] as const).slice() : [])),
  }
  const audit: ModerationAudit = {
    append: vi.fn((entry: AuditEntry) => {
      events.push(`audit:${entry.action}`)
      entries.push(entry)
      return Promise.resolve()
    }),
  }
  const posts: ModerationPostsRepository = {
    exists: vi.fn((id: string) => Promise.resolve(id === POST_ID)),
    setVerified: vi.fn((_id: string, verified: boolean) => {
      events.push(`mongo:${verified}`)
      return options.setVerifiedFails ? Promise.reject(new Error('mongo down')) : Promise.resolve()
    }),
  }
  const database = options.database ?? true
  return { events, entries, rbac, audit, posts, deps: { rbac: database ? rbac : undefined, audit: database ? audit : undefined, posts } }
}

const closers: Array<() => Promise<void>> = []

async function start(deps: ReturnType<typeof setup>['deps']): Promise<string> {
  const verifyToken = createVerifyFirebaseToken((token) => {
    if (token === 'mod-token') return Promise.resolve({ uid: 'uid-mod', name: 'Moderator' })
    if (token === 'member-token') return Promise.resolve({ uid: 'uid-member', name: 'Member' })
    return Promise.reject(new Error('bad'))
  })
  const app = createApp({ registerRoutes: (instance) => instance.use(createModerationRouter({ verifyToken, ...deps })) })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

function send(url: string, method: string, token?: string, body?: unknown) {
  return fetch(url, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('POST and DELETE /api/v2/posts/:id/verify', () => {
  it('answers 401 without a token and 403 without the role, writing nothing', async () => {
    const { deps, events } = setup()
    const base = await start(deps)
    expect((await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'POST')).status).toBe(401)
    expect((await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'POST', 'member-token')).status).toBe(403)
    expect((await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'DELETE', 'member-token')).status).toBe(403)
    expect(events).toEqual([])
  })

  it('appends the audit row before it sets moderatorVerified, and answers 200', async () => {
    const { deps, events, entries } = setup()
    const base = await start(deps)
    const response = await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'POST', 'mod-token', { reason: 'Matches the referee report' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ _id: POST_ID, moderatorVerified: true })
    expect(events).toEqual(['audit:post_verify', 'mongo:true'])
    expect(entries[0]).toEqual({ actorUserId: 'db-uid-mod', targetId: POST_ID, action: 'post_verify', reason: 'Matches the referee report' })
  })

  it('unverifies with a post_unverify row first', async () => {
    const { deps, events } = setup()
    const base = await start(deps)
    const response = await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'DELETE', 'mod-token')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ _id: POST_ID, moderatorVerified: false })
    expect(events).toEqual(['audit:post_unverify', 'mongo:false'])
  })

  it('appends post_verify_reverted and answers 500 when the Mongo update fails', async () => {
    const { deps, events } = setup({ setVerifiedFails: true })
    const base = await start(deps)
    const response = await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'POST', 'mod-token')
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain('mongo down')
    expect(events).toEqual(['audit:post_verify', 'mongo:true', 'audit:post_verify_reverted'])
  })

  it('answers 404 with no audit row for an unknown or malformed post id', async () => {
    const { deps, events } = setup()
    const base = await start(deps)
    expect((await send(`${base}/api/v2/posts/${MISSING_ID}/verify`, 'POST', 'mod-token')).status).toBe(404)
    expect((await send(`${base}/api/v2/posts/not-an-id/verify`, 'POST', 'mod-token')).status).toBe(404)
    expect(events).toEqual([])
  })

  it('answers 400 for a body with unknown keys or a reason over 500 characters', async () => {
    const { deps, events } = setup()
    const base = await start(deps)
    expect((await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'POST', 'mod-token', { reason: 'r'.repeat(501) })).status).toBe(400)
    expect((await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'POST', 'mod-token', { actorUserId: 'x' })).status).toBe(400)
    expect(events).toEqual([])
  })

  it('answers 503 without PostgreSQL and touches no post', async () => {
    const { deps, events } = setup({ database: false })
    const base = await start(deps)
    expect((await send(`${base}/api/v2/posts/${POST_ID}/verify`, 'POST', 'mod-token')).status).toBe(503)
    expect(events).toEqual([])
  })
})

describe('GET /api/v2/users/me', () => {
  it('answers 401 without a token', async () => {
    const { deps } = setup()
    const base = await start(deps)
    expect((await send(`${base}/api/v2/users/me`, 'GET')).status).toBe(401)
  })

  it('upserts the caller and returns the role names', async () => {
    const { deps, rbac } = setup()
    const base = await start(deps)
    const mod = await send(`${base}/api/v2/users/me`, 'GET', 'mod-token')
    expect(mod.status).toBe(200)
    expect(await mod.json()).toEqual({ roles: ['member', 'moderator'] })
    expect(rbac.ensureUser).toHaveBeenCalledWith('uid-mod', 'Moderator')
    expect(await (await send(`${base}/api/v2/users/me`, 'GET', 'member-token')).json()).toEqual({ roles: [] })
  })

  it('answers 503 without PostgreSQL', async () => {
    const { deps } = setup({ database: false })
    const base = await start(deps)
    expect((await send(`${base}/api/v2/users/me`, 'GET', 'mod-token')).status).toBe(503)
  })
})
