import { describe, expect, it } from 'vitest'
import * as auditServer from '@uits3t/mcp-audit-server'
import type { LeakFinding, RunQaAgentOptions, RunQaAgentOutcome } from '@uits3t/mcp-audit-server'

describe('@uits3t/mcp-audit-server package entry', () => {
  it('exports the shared scanner, path guard and approval runner as runtime values', () => {
    for (const name of ['scanText', 'maskSecret', 'findUnignoredEnvFiles', 'resolveInsideRoot', 'runQaAgent'] as const) {
      expect(typeof auditServer[name], name).toBe('function')
    }
    expect(new auditServer.PathOutsideRootError()).toBeInstanceOf(Error)
    expect(auditServer.SERVER_INFO).toEqual({ name: 'mcp-audit-server', version: '0.1.0' })
  })

  it('re-exports the same behaviour as the source modules', () => {
    const findings: LeakFinding[] = auditServer.scanText('.env', 'API_KEY=placeholder-value-for-test')
    expect(findings.every((finding) => !finding.maskedValue.includes('placeholder-value-for-test'))).toBe(true)
    expect(() => auditServer.resolveInsideRoot('/root', '../outside')).toThrow(auditServer.PathOutsideRootError)
  })

  it('exports the approval runner option and outcome types', () => {
    const outcome: Pick<RunQaAgentOutcome, never> = {}
    const options: Pick<RunQaAgentOptions, never> = {}
    expect([outcome, options]).toHaveLength(2)
  })
})
