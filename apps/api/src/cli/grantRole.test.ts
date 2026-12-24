import { describe, expect, it, vi } from 'vitest'
import type { AuditEntry } from '../lib/moderationAudit.ts'
import { grantRole, parseGrantArgs, runGrantRole } from './grantRole.ts'
import type { GrantStore, GrantTx } from './grantRole.ts'

function fakeStore(options: { alreadyHeld?: boolean; failAudit?: boolean } = {}) {
  const log: string[] = []
  const audits: AuditEntry[] = []
  const tx: GrantTx = {
    upsertUser: vi.fn((uid: string) => {
      log.push(`user:${uid}`)
      return Promise.resolve({ id: '3f2b8c1e-0a4d-4e8b-9c7f-1d2e3f4a5b6c' })
    }),
    findRoleId: vi.fn((name: string) => Promise.resolve(name === 'moderator' ? 2 : name === 'member' ? 1 : null)),
    addUserRole: vi.fn((_userId: string, roleId: number) => {
      log.push(`role:${roleId}`)
      return Promise.resolve(!options.alreadyHeld)
    }),
    appendAudit: vi.fn((entry: AuditEntry) => {
      log.push(`audit:${entry.action}`)
      audits.push(entry)
      return options.failAudit ? Promise.reject(new Error('audit failed')) : Promise.resolve()
    }),
  }
  const transaction = vi.fn()
  async function runInTransaction<T>(work: (client: GrantTx) => Promise<T>): Promise<T> {
    transaction()
    log.push('begin')
    try {
      const result = await work(tx)
      log.push('commit')
      return result
    } catch (error) {
      log.push('rollback')
      throw error
    }
  }
  const store: GrantStore = { transaction: runInTransaction }
  return { store, transaction, log, audits }
}

describe('parseGrantArgs', () => {
  it('reads a uid and a known role', () => {
    expect(parseGrantArgs(['uid-1', 'moderator'])).toEqual({ firebaseUid: 'uid-1', role: 'moderator' })
  })

  it('refuses a missing argument, extra arguments and an unknown role', () => {
    expect(() => parseGrantArgs(['uid-1'])).toThrow(/usage/i)
    expect(() => parseGrantArgs(['uid-1', 'moderator', 'x'])).toThrow(/usage/i)
    expect(() => parseGrantArgs(['uid-1', 'admin'])).toThrow(/unknown role/i)
  })
})

describe('grantRole', () => {
  it('upserts the user, adds the role and appends a role_grant row in one transaction', async () => {
    const { store, transaction, log, audits } = fakeStore()
    const result = await grantRole(store, { firebaseUid: 'uid-1', role: 'moderator' })
    expect(result).toEqual({ granted: true })
    expect(transaction).toHaveBeenCalledTimes(1)
    expect(log).toEqual(['begin', 'user:uid-1', 'role:2', 'audit:role_grant', 'commit'])
    expect(audits[0]).toEqual({
      actorUserId: '3f2b8c1e-0a4d-4e8b-9c7f-1d2e3f4a5b6c',
      targetId: 'uid-1',
      action: 'role_grant',
      reason: 'moderator granted by the grantRole command',
    })
  })

  it('writes no audit row when the user already holds the role', async () => {
    const { store, log } = fakeStore({ alreadyHeld: true })
    expect(await grantRole(store, { firebaseUid: 'uid-1', role: 'moderator' })).toEqual({ granted: false })
    expect(log).toEqual(['begin', 'user:uid-1', 'role:2', 'commit'])
  })

  it('rolls the whole grant back when the audit row fails', async () => {
    const { store, log } = fakeStore({ failAudit: true })
    await expect(grantRole(store, { firebaseUid: 'uid-1', role: 'moderator' })).rejects.toThrow('audit failed')
    expect(log.at(-1)).toBe('rollback')
  })
})

describe('runGrantRole', () => {
  it('prints what it did to stderr and never the database URL', async () => {
    const { store } = fakeStore()
    const lines: string[] = []
    const code = await runGrantRole(['uid-1', 'moderator'], {
      env: { DATABASE_URL: 'postgresql://user:hunter2@127.0.0.1:5432/db' },
      openStore: () => ({ store, close: () => Promise.resolve() }),
      writeError: (line) => lines.push(line),
    })
    expect(code).toBe(0)
    expect(lines).toEqual(['Granted moderator to uid-1.'])
    expect(lines.join('\n')).not.toContain('hunter2')
  })

  it('refuses an unknown role before opening the database', async () => {
    const openStore = vi.fn()
    const lines: string[] = []
    const code = await runGrantRole(['uid-1', 'admin'], { env: { DATABASE_URL: 'postgresql://x' }, openStore, writeError: (line) => lines.push(line) })
    expect(code).toBe(1)
    expect(openStore).not.toHaveBeenCalled()
    expect(lines[0]).toMatch(/unknown role/i)
  })

  it('needs DATABASE_URL, and prints only the error type when the database fails', async () => {
    const lines: string[] = []
    expect(await runGrantRole(['uid-1', 'moderator'], { env: {}, openStore: vi.fn(), writeError: (line) => lines.push(line) })).toBe(1)
    expect(lines[0]).toMatch(/DATABASE_URL/)

    const failing = { transaction: () => Promise.reject(new Error('connect ECONNREFUSED postgresql://user:hunter2@host')) }
    lines.length = 0
    const code = await runGrantRole(['uid-1', 'moderator'], {
      env: { DATABASE_URL: 'postgresql://user:hunter2@host' },
      openStore: () => ({ store: failing, close: () => Promise.resolve() }),
      writeError: (line) => lines.push(line),
    })
    expect(code).toBe(1)
    expect(lines.join('\n')).not.toContain('hunter2')
  })
})
