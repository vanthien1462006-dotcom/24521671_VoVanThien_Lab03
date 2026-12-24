import type { PrismaClient } from '../generated/prisma/client.ts'

/** The roles the first migration seeds (TASK_DECOMPOSITION 13.5.1). */
export const ROLE_NAMES = ['member', 'moderator'] as const
export type RoleName = (typeof ROLE_NAMES)[number]

const DISPLAY_NAME_MAX = 100

function isRoleName(value: string): value is RoleName {
  return (ROLE_NAMES as readonly string[]).includes(value)
}

/** The storage RBAC needs. Tests inject a fake; production uses Prisma. */
export interface RbacRepository {
  upsertUser(firebaseUid: string, displayName: string): Promise<{ id: string }>
  roleNamesOf(firebaseUid: string): Promise<string[]>
}

export interface Rbac {
  /** Creates the user on first sight and refreshes the display name afterwards. */
  ensureUser(firebaseUid: string, displayName: string): Promise<{ id: string }>
  hasRole(firebaseUid: string, role: RoleName): Promise<boolean>
  rolesOf(firebaseUid: string): Promise<RoleName[]>
}

export function createRbac(repository: RbacRepository): Rbac {
  return {
    async ensureUser(firebaseUid, displayName) {
      if (firebaseUid.length === 0) {
        throw new Error('A Firebase uid is required')
      }
      const name = displayName.trim().slice(0, DISPLAY_NAME_MAX) || firebaseUid
      return repository.upsertUser(firebaseUid, name)
    },
    async hasRole(firebaseUid, role) {
      const names = await repository.roleNamesOf(firebaseUid)
      return names.includes(role)
    },
    async rolesOf(firebaseUid) {
      const names = await repository.roleNamesOf(firebaseUid)
      return ROLE_NAMES.filter((role) => names.some((name) => name === role && isRoleName(name)))
    },
  }
}

/** The Prisma 7 implementation (pg driver adapter). Typechecked here; run only against the author's database. */
export function createPrismaRbacRepository(prisma: PrismaClient): RbacRepository {
  return {
    async upsertUser(firebaseUid, displayName) {
      const user = await prisma.user.upsert({
        where: { firebaseUid },
        create: { firebaseUid, displayName },
        update: { displayName },
        select: { id: true },
      })
      return user
    },
    async roleNamesOf(firebaseUid) {
      const rows = await prisma.userRole.findMany({
        where: { user: { firebaseUid } },
        select: { role: { select: { name: true } } },
      })
      return rows.map((row) => row.role.name)
    },
  }
}
