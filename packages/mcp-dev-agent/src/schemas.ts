import * as z from 'zod/v4'

/** The tool contracts of Homework 2 (TASK_DECOMPOSITION.md 11.2). Every input rejects unknown keys. */

export const ROUTE_RULES = [
  'button-without-name',
  'link-without-name',
  'image-without-name',
  'heading-level-skip',
  'multiple-h1',
] as const

export type RouteRule = (typeof ROUTE_RULES)[number]

export const ScanEnvSecretsInput = z.strictObject({
  dir: z.string().describe('Directory to scan, relative to the server root (use "." for the root itself)'),
  includeEnvFiles: z.boolean().optional().describe('Also scan .env files; their values are still masked'),
})

export const SecretFinding = z.object({
  file: z.string().describe('Path relative to the server root, with forward slashes'),
  line: z.number().int().describe('1-based line number'),
  rule: z.string().describe('Rule id, for example aws-access-key or ast-secret-literal'),
  maskedValue: z.string().describe('At most four leading characters of the match, then ***'),
})

export const ScanEnvSecretsOutput = z.object({
  findingCount: z.number().int(),
  findings: z.array(SecretFinding),
  unignoredEnvFiles: z.array(z.string()),
})

export const AuditWcagRouteInput = z.strictObject({
  url: z.string().describe('Loopback http URL, or an https URL whose origin is in AUDIT_ALLOWED_ORIGINS'),
  timeoutMs: z.number().int().min(1000).max(30000).default(10000).describe('Navigation timeout in milliseconds'),
})

export const RouteViolation = z.object({
  rule: z.enum(ROUTE_RULES),
  role: z.string().describe('ARIA role of the node'),
  name: z.string().optional().describe('Accessible name, when the node has one'),
  message: z.string().describe('What is wrong and how to fix it'),
})

export const AuditWcagRouteOutput = z.object({
  url: z.string(),
  violationCount: z.number().int(),
  violations: z.array(RouteViolation),
})

export const ProposeA11yPatchInput = z.strictObject({
  path: z.string().describe('File to change, relative to the server root'),
  find: z.string().describe('Exact text that occurs once in the file'),
  replace: z.string().describe('Text to put in its place'),
  reason: z.string().min(1).max(200).describe('Why the change fixes an accessibility problem'),
})

export const ProposeA11yPatchOutput = z.object({
  applied: z.boolean(),
  path: z.string(),
  diff: z.string().describe('Unified diff that was shown to the human'),
})

export type ScanEnvSecretsResult = z.infer<typeof ScanEnvSecretsOutput>
export type AuditWcagRouteResult = z.infer<typeof AuditWcagRouteOutput>
export type RouteViolationItem = z.infer<typeof RouteViolation>
export type ProposeA11yPatchResult = z.infer<typeof ProposeA11yPatchOutput>
