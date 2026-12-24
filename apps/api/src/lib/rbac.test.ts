import { describe, expect, it, vi } from 'vitest'
import { createRbac, ROLE_NAMES } from './rbac.ts'
import type { RbacRepository } from './rbac.ts'

function fakeRepository(roles: Record<string, string[]> = {}) {
  const upsertUser = vi.fn<RbacRepository['upsertUser']>((firebaseUid) => Promise.resolve({ id: `user-${firebaseUid}` }))
  const roleNamesOf = vi.fn<RbacRepository['roleNamesOf']>((firebaseUid) => Promise.resolve(roles[firebaseUid] ?? []))
  return { repository: { upsertUser, roleNamesOf } satisfies RbacRepository, upsertUser, roleNamesOf }
}

describe('ROLE_NAMES', () => {
  it('lists the two seeded roles', () => {
    expect(ROLE_NAMES).toEqual(['member', 'moderator'])
  })
})

describe('createRbac', () => {
  it('ensureUser upserts with a trimmed display name and returns the user id', async () => {
    const { repository, upsertUser } = fakeRepository()
    const rbac = createRbac(repository)
    expect(await rbac.ensureUser('uid-1', '  Sample User  ')).toEqual({ id: 'user-uid-1' })
    expect(upsertUser).toHaveBeenCalledWith('uid-1', 'Sample User')
  })

  it('ensureUser stores an empty display name as the uid, and refuses an empty uid', async () => {
    const { repository, upsertUser } = fakeRepository()
    const rbac = createRbac(repository)
    await rbac.ensureUser('uid-2', '   ')
    expect(upsertUser).toHaveBeenCalledWith('uid-2', 'uid-2')
    await expect(rbac.ensureUser('', 'name')).rejects.toThrow(/firebase uid/i)
    expect(upsertUser).toHaveBeenCalledTimes(1)
  })

  it('ensureUser cuts a display name longer than 100 characters', async () => {
    const { repository, upsertUser } = fakeRepository()
    await createRbac(repository).ensureUser('uid-3', 'a'.repeat(150))
    expect(upsertUser).toHaveBeenCalledWith('uid-3', 'a'.repeat(100))
  })

  it('hasRole is true only for a role the user holds', async () => {
    const { repository } = fakeRepository({ 'uid-mod': ['member', 'moderator'], 'uid-member': ['member'] })
    const rbac = createRbac(repository)
    expect(await rbac.hasRole('uid-mod', 'moderator')).toBe(true)
    expect(await rbac.hasRole('uid-member', 'moderator')).toBe(false)
    expect(await rbac.hasRole('uid-unknown', 'moderator')).toBe(false)
  })

  it('rolesOf returns known role names only, sorted and without duplicates', async () => {
    const { repository } = fakeRepository({ 'uid-1': ['moderator', 'superuser', 'member', 'moderator'] })
    expect(await createRbac(repository).rolesOf('uid-1')).toEqual(['member', 'moderator'])
  })
})
