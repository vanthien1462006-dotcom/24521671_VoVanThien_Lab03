import * as z from 'zod/v4'

/** The values the database check allows in `moderation_audit_log.action`. */
export const AUDIT_ACTIONS = ['post_verify', 'post_unverify', 'post_verify_reverted', 'role_grant'] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

const AuditEntrySchema = z.object({
  actorUserId: z.uuid(),
  targetId: z.string().min(1).max(200),
  action: z.enum(AUDIT_ACTIONS),
  reason: z.string().max(500).nullish(),
})

export type AuditEntry = z.input<typeof AuditEntrySchema>

/** The one Prisma method the writer uses; `PrismaClient` and a transaction client both fit. */
export interface RawExecutor {
  $executeRaw(strings: TemplateStringsArray, ...values: unknown[]): PromiseLike<number>
}

export interface ModerationAudit {
  /** Appends one row. The table is append-only; there is no update or delete. */
  append(entry: AuditEntry): Promise<void>
}

/**
 * Writes the moderation audit log with `$executeRaw` as a tagged template, so every value
 * is a bound parameter and no SQL is built by concatenation (invariant 3).
 */
export function createModerationAudit(db: RawExecutor): ModerationAudit {
  return {
    async append(entry) {
      const { actorUserId, targetId, action, reason } = AuditEntrySchema.parse(entry)
      const inserted = await db.$executeRaw`
        INSERT INTO "moderation_audit_log" ("actor_user_id", "target_id", "action", "reason")
        VALUES (${actorUserId}::uuid, ${targetId}, ${action}, ${reason ?? null})`
      if (inserted !== 1) {
        throw new Error('The audit row was not written')
      }
    },
  }
}
