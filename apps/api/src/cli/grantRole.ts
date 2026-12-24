import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.ts'
import type { Prisma } from '../generated/prisma/client.ts'
import { createModerationAudit } from '../lib/moderationAudit.ts'
import type { AuditEntry } from '../lib/moderationAudit.ts'
import { ROLE_NAMES } from '../lib/rbac.ts'
import type { RoleName } from '../lib/rbac.ts'

// Usage: node --env-file-if-exists=../../.env src/cli/grantRole.ts <firebaseUid> moderator
// Roles have no UI (D28); this command is the only way to grant one, and it is audited.

const USAGE = 'Usage: grantRole <firebaseUid> <role>, role one of: member, moderator'

/** The steps of one grant, all inside one transaction. */
export interface GrantTx {
  upsertUser(firebaseUid: string): Promise<{ id: string }>
  findRoleId(name: RoleName): Promise<number | null>
  /** Resolves false when the user already holds the role. */
  addUserRole(userId: string, roleId: number): Promise<boolean>
  appendAudit(entry: AuditEntry): Promise<void>
}

export interface GrantStore {
  transaction<T>(work: (tx: GrantTx) => Promise<T>): Promise<T>
}

export interface GrantRequest {
  firebaseUid: string
  role: RoleName
}

function isRoleName(value: string): value is RoleName {
  return (ROLE_NAMES as readonly string[]).includes(value)
}

export function parseGrantArgs(args: readonly string[]): GrantRequest {
  const [firebaseUid, role] = args
  if (args.length !== 2 || firebaseUid === undefined || role === undefined || firebaseUid.length === 0) {
    throw new Error(USAGE)
  }
  if (!isRoleName(role)) {
    throw new Error(`Unknown role "${role}". ${USAGE}`)
  }
  return { firebaseUid, role }
}

/**
 * Grants a role and appends a `role_grant` audit row in one transaction, so a grant never
 * exists without its audit row. The CLI has no signed-in actor, so the row names the
 * granted user as the actor and says in `reason` that the command granted it.
 */
export async function grantRole(store: GrantStore, { firebaseUid, role }: GrantRequest): Promise<{ granted: boolean }> {
  return store.transaction(async (tx) => {
    const user = await tx.upsertUser(firebaseUid)
    const roleId = await tx.findRoleId(role)
    if (roleId === null) {
      throw new Error(`The role "${role}" is not seeded; run the migrations first`)
    }
    const granted = await tx.addUserRole(user.id, roleId)
    if (granted) {
      await tx.appendAudit({
        actorUserId: user.id,
        targetId: firebaseUid,
        action: 'role_grant',
        reason: `${role} granted by the grantRole command`,
      })
    }
    return { granted }
  })
}

function prismaTx(tx: Prisma.TransactionClient): GrantTx {
  const audit = createModerationAudit(tx)
  return {
    upsertUser: (firebaseUid) =>
      tx.user.upsert({
        where: { firebaseUid },
        // The display name is refreshed on the user's first moderator request.
        create: { firebaseUid, displayName: firebaseUid },
        update: {},
        select: { id: true },
      }),
    async findRoleId(name) {
      const found = await tx.role.findUnique({ where: { name }, select: { id: true } })
      return found?.id ?? null
    },
    async addUserRole(userId, roleId) {
      const existing = await tx.userRole.findUnique({ where: { userId_roleId: { userId, roleId } } })
      if (existing) {
        return false
      }
      await tx.userRole.create({ data: { userId, roleId } })
      return true
    },
    appendAudit: (entry) => audit.append(entry),
  }
}

export interface RunGrantRoleDeps {
  env: Readonly<Record<string, string | undefined>>
  openStore: (databaseUrl: string) => { store: GrantStore; close: () => Promise<void> }
  writeError: (line: string) => void
}

function openPrismaStore(databaseUrl: string) {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) })
  const store: GrantStore = { transaction: (work) => prisma.$transaction((tx) => work(prismaTx(tx))) }
  return { store, close: () => prisma.$disconnect() }
}

/** Returns the exit code. Prints to stderr only what it did, never the database URL or a driver message. */
export async function runGrantRole(args: readonly string[], deps: RunGrantRoleDeps): Promise<number> {
  let request: GrantRequest
  try {
    request = parseGrantArgs(args)
  } catch (error) {
    deps.writeError(error instanceof Error ? error.message : USAGE)
    return 1
  }
  const databaseUrl = deps.env.DATABASE_URL
  if (databaseUrl === undefined || databaseUrl.length === 0) {
    deps.writeError('DATABASE_URL is not set.')
    return 1
  }
  const { store, close } = deps.openStore(databaseUrl)
  try {
    const { granted } = await grantRole(store, request)
    deps.writeError(
      granted ? `Granted ${request.role} to ${request.firebaseUid}.` : `${request.firebaseUid} already has ${request.role}.`,
    )
    return 0
  } catch (error) {
    deps.writeError(`The grant failed (${error instanceof Error ? error.name : typeof error}); nothing was changed.`)
    return 1
  } finally {
    await close()
  }
}

if (import.meta.main) {
  process.exitCode = await runGrantRole(process.argv.slice(2), {
    env: process.env,
    openStore: openPrismaStore,
    writeError: (line) => console.error(line),
  })
}
