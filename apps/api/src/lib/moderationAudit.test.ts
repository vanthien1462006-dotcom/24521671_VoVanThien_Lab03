import { describe, expect, it } from 'vitest'
import { AUDIT_ACTIONS, createModerationAudit } from './moderationAudit.ts'
import type { RawExecutor } from './moderationAudit.ts'

function fakeExecutor(result = 1) {
  const calls: Array<{ strings: readonly string[]; values: unknown[] }> = []
  const executor: RawExecutor = {
    $executeRaw(strings: TemplateStringsArray, ...values: unknown[]) {
      calls.push({ strings: [...strings], values })
      return Promise.resolve(result)
    },
  }
  return { executor, calls }
}

const ACTOR = '3f2b8c1e-0a4d-4e8b-9c7f-1d2e3f4a5b6c'
const hostile = "x'); DROP TABLE moderation_audit_log; --"

describe('createModerationAudit', () => {
  it('lists exactly the actions the database check allows', () => {
    expect(AUDIT_ACTIONS).toEqual(['post_verify', 'post_unverify', 'post_verify_reverted', 'role_grant'])
  })

  it('inserts one row with every value as a parameter, never inside the SQL text', async () => {
    const { executor, calls } = fakeExecutor()
    await createModerationAudit(executor).append({ actorUserId: ACTOR, targetId: hostile, action: 'post_verify', reason: hostile })
    expect(calls).toHaveLength(1)
    const [call] = calls
    const sql = call?.strings.join('?') ?? ''
    expect(sql).toMatch(/INSERT INTO "moderation_audit_log"/)
    expect(call?.values).toEqual([ACTOR, hostile, 'post_verify', hostile])
    for (const value of [ACTOR, hostile, 'post_verify']) {
      expect(sql).not.toContain(value)
    }
  })

  it('passes a missing reason as null', async () => {
    const { executor, calls } = fakeExecutor()
    await createModerationAudit(executor).append({ actorUserId: ACTOR, targetId: 'post-1', action: 'post_unverify' })
    expect(calls[0]?.values).toEqual([ACTOR, 'post-1', 'post_unverify', null])
  })

  it('refuses an unknown action, an empty target and a reason over 500 characters before touching the database', async () => {
    const { executor, calls } = fakeExecutor()
    const audit = createModerationAudit(executor)
    await expect(audit.append({ actorUserId: ACTOR, targetId: 'post-1', action: 'post_delete' as 'post_verify' })).rejects.toThrow()
    await expect(audit.append({ actorUserId: ACTOR, targetId: '', action: 'post_verify' })).rejects.toThrow()
    await expect(audit.append({ actorUserId: ACTOR, targetId: 'p', action: 'post_verify', reason: 'r'.repeat(501) })).rejects.toThrow()
    await expect(audit.append({ actorUserId: 'not-a-uuid', targetId: 'p', action: 'post_verify' })).rejects.toThrow()
    expect(calls).toHaveLength(0)
  })

  it('throws when the database reports no inserted row', async () => {
    const { executor } = fakeExecutor(0)
    await expect(createModerationAudit(executor).append({ actorUserId: ACTOR, targetId: 'p', action: 'role_grant' })).rejects.toThrow(/not written/)
  })
})
