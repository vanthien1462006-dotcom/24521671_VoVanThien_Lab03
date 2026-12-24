import { describe, expect, it } from 'vitest'
import {
  AuditWcagRouteInput,
  AuditWcagRouteOutput,
  ProposeA11yPatchInput,
  ProposeA11yPatchOutput,
  ScanEnvSecretsInput,
  ScanEnvSecretsOutput,
} from './schemas.ts'

describe('scan_env_secrets schemas', () => {
  it('accepts a directory with or without includeEnvFiles', () => {
    expect(ScanEnvSecretsInput.parse({ dir: '.' })).toEqual({ dir: '.' })
    expect(ScanEnvSecretsInput.parse({ dir: 'apps', includeEnvFiles: true })).toEqual({ dir: 'apps', includeEnvFiles: true })
  })

  it('rejects a missing dir, a wrong type and extra keys', () => {
    expect(ScanEnvSecretsInput.safeParse({}).success).toBe(false)
    expect(ScanEnvSecretsInput.safeParse({ dir: '.', includeEnvFiles: 'yes' }).success).toBe(false)
    expect(ScanEnvSecretsInput.safeParse({ dir: '.', recursive: true }).success).toBe(false)
  })

  it('describes findings with a masked value and the unignored env files', () => {
    const output = {
      findingCount: 1,
      findings: [{ file: 'a.ts', line: 3, rule: 'ast-secret-literal', maskedValue: 'abcd***' }],
      unignoredEnvFiles: ['.env.local'],
    }
    expect(ScanEnvSecretsOutput.parse(output)).toEqual(output)
    expect(ScanEnvSecretsOutput.safeParse({ ...output, findingCount: 1.5 }).success).toBe(false)
  })
})

describe('audit_wcag_route schemas', () => {
  it('defaults timeoutMs to 10000', () => {
    expect(AuditWcagRouteInput.parse({ url: 'http://127.0.0.1:5173/' })).toEqual({ url: 'http://127.0.0.1:5173/', timeoutMs: 10000 })
  })

  it('accepts timeoutMs from 1000 to 30000 and rejects values outside or fractional', () => {
    expect(AuditWcagRouteInput.parse({ url: 'u', timeoutMs: 1000 }).timeoutMs).toBe(1000)
    expect(AuditWcagRouteInput.parse({ url: 'u', timeoutMs: 30000 }).timeoutMs).toBe(30000)
    for (const timeoutMs of [999, 30001, 1500.5]) {
      expect(AuditWcagRouteInput.safeParse({ url: 'u', timeoutMs }).success, String(timeoutMs)).toBe(false)
    }
  })

  it('rejects extra keys', () => {
    expect(AuditWcagRouteInput.safeParse({ url: 'u', headless: false }).success).toBe(false)
  })

  it('allows only the five rules and an optional name', () => {
    const output = {
      url: 'http://127.0.0.1:5173/',
      violationCount: 2,
      violations: [
        { rule: 'button-without-name', role: 'button', message: 'm' },
        { rule: 'heading-level-skip', role: 'heading', name: 'Feed', message: 'm' },
      ],
    }
    expect(AuditWcagRouteOutput.parse(output)).toEqual(output)
    for (const rule of ['link-without-name', 'image-without-name', 'multiple-h1']) {
      expect(AuditWcagRouteOutput.safeParse({ ...output, violations: [{ rule, role: 'r', message: 'm' }] }).success).toBe(true)
    }
    expect(AuditWcagRouteOutput.safeParse({ ...output, violations: [{ rule: 'color-contrast', role: 'r', message: 'm' }] }).success).toBe(false)
  })
})

describe('propose_a11y_patch schemas', () => {
  const valid = { path: 'apps/web/src/A.tsx', find: '<button>', replace: '<button type="button">', reason: 'Add a type' }

  it('accepts a reason of 1 to 200 characters', () => {
    expect(ProposeA11yPatchInput.parse(valid)).toEqual(valid)
    expect(ProposeA11yPatchInput.parse({ ...valid, reason: 'r'.repeat(200) }).reason).toHaveLength(200)
  })

  it('rejects an empty or too long reason, a missing field and extra keys', () => {
    expect(ProposeA11yPatchInput.safeParse({ ...valid, reason: '' }).success).toBe(false)
    expect(ProposeA11yPatchInput.safeParse({ ...valid, reason: 'r'.repeat(201) }).success).toBe(false)
    const withoutFind = { path: valid.path, replace: valid.replace, reason: valid.reason }
    expect(ProposeA11yPatchInput.safeParse(withoutFind).success).toBe(false)
    expect(ProposeA11yPatchInput.safeParse({ ...valid, approved: true }).success).toBe(false)
  })

  it('describes the outcome with applied, path and diff', () => {
    const output = { applied: false, path: 'a.tsx', diff: '--- a.tsx\n+++ a.tsx\n' }
    expect(ProposeA11yPatchOutput.parse(output)).toEqual(output)
    expect(ProposeA11yPatchOutput.safeParse({ applied: 'no', path: 'a', diff: '' }).success).toBe(false)
  })
})
