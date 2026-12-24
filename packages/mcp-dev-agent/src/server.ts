import { createHash } from 'node:crypto'
import { lstat, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, join, relative } from 'node:path'
import { acceptedContent, CLIENT_CAPABILITIES_META_KEY, inputRequired, inputResponse, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { findUnignoredEnvFiles, PathOutsideRootError, resolveInsideRoot } from '@uits3t/mcp-audit-server'
import { SERVER_INFO } from './index.ts'
import { checkAuditUrl } from './lib/auditUrlPolicy.ts'
import { buildUnifiedDiff, DiffMatchError } from './lib/buildUnifiedDiff.ts'
import { findRouteViolations, parseAriaSnapshot } from './lib/parseAriaSnapshot.ts'
import { scanEnvSecrets } from './lib/scanEnvSecrets.ts'
import type { SecretFinding } from './lib/scanEnvSecrets.ts'
import {
  AuditWcagRouteInput,
  AuditWcagRouteOutput,
  ProposeA11yPatchInput,
  ProposeA11yPatchOutput,
  ScanEnvSecretsInput,
  ScanEnvSecretsOutput,
} from './schemas.ts'
import type { AuditWcagRouteResult, RouteViolationItem, ScanEnvSecretsResult } from './schemas.ts'

const SKIPPED_DIRECTORIES = new Set(['node_modules', '.git', 'dist', 'coverage'])
const MAX_FILES = 5000
const MAX_FILE_BYTES = 1024 * 1024
const ENV_FILE = /^\.env(?:\..+)?$/

/** The part of a Playwright page the audit uses. Tests inject a fake. */
export interface AuditPage {
  goto(url: string, options: { timeout: number; waitUntil: 'load' }): Promise<unknown>
  url(): string
  locator(selector: string): { ariaSnapshot(options: { timeout: number }): Promise<string> }
}

/** The part of a Playwright browser the audit uses. */
export interface AuditBrowser {
  newPage(): Promise<AuditPage>
  close(): Promise<void>
}

export type LaunchBrowser = () => Promise<AuditBrowser>

export interface DevAgentServerOptions {
  /** Every path a tool receives is resolved inside this directory. */
  rootDir: string
  /** Comma-separated https origins `audit_wcag_route` may open. Defaults to `AUDIT_ALLOWED_ORIGINS`. */
  allowedOrigins?: string
  /** Starts a browser. Defaults to headless Chromium from the installed `playwright`. */
  launchBrowser?: LaunchBrowser
  /** Writes an approved patch. Defaults to `fs.writeFile`; tests inject one that counts writes. */
  writeFileImpl?: (path: string, text: string) => Promise<void>
}

/** Loaded only when a route is audited, so the other tools and the tests never start Playwright. */
const launchChromium: LaunchBrowser = async () => {
  const { chromium } = await import('playwright')
  return chromium.launch({ headless: true })
}

/** A failure the model can understand and act on. It becomes an `isError` result, never a crash. */
class ToolFailure extends Error {}

function toPosix(path: string): string {
  return path.split('\\').join('/')
}

function isEnvFile(file: string): boolean {
  const name = basename(file)
  return ENV_FILE.test(name) && name !== '.env.example'
}

async function collectFiles(directory: string): Promise<string[]> {
  const files: string[] = []
  const pending = [directory]
  while (pending.length > 0) {
    const current = pending.pop()
    if (current === undefined) {
      break
    }
    for (const entry of await readdir(current, { withFileTypes: true })) {
      // Symbolic links are never followed, so a link cannot lead the scan out of the root.
      if (entry.isSymbolicLink()) {
        continue
      }
      const full = join(current, entry.name)
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRECTORIES.has(entry.name)) {
          pending.push(full)
        }
      } else if (entry.isFile()) {
        files.push(full)
        if (files.length > MAX_FILES) {
          throw new ToolFailure(`The directory has more than ${MAX_FILES} files. Scan a smaller directory.`)
        }
      }
    }
  }
  return files
}

async function listFiles(rootDir: string, requested: string): Promise<string[]> {
  let directory: string
  try {
    directory = resolveInsideRoot(rootDir, requested)
  } catch (error) {
    if (error instanceof PathOutsideRootError) {
      throw new ToolFailure(error.message)
    }
    throw error
  }
  try {
    if (!(await stat(directory)).isDirectory()) {
      throw new ToolFailure('The path is not a directory')
    }
  } catch (error) {
    throw error instanceof ToolFailure ? error : new ToolFailure('The directory was not found')
  }
  try {
    return await collectFiles(directory)
  } catch (error) {
    throw error instanceof ToolFailure ? error : new ToolFailure('The directory could not be read')
  }
}

/** The file's text, or `undefined` when it is too large or binary to scan. */
async function readText(file: string, shown: string): Promise<string | undefined> {
  let buffer: Buffer
  try {
    if ((await stat(file)).size > MAX_FILE_BYTES) {
      return undefined
    }
    buffer = await readFile(file)
  } catch {
    throw new ToolFailure(`A file could not be read: ${shown}`)
  }
  return buffer.includes(0) ? undefined : buffer.toString('utf8')
}

async function readGitignore(rootDir: string): Promise<string> {
  try {
    return await readFile(join(rootDir, '.gitignore'), 'utf8')
  } catch {
    return ''
  }
}

async function scanSecrets(rootDir: string, dir: string, includeEnvFiles: boolean): Promise<ScanEnvSecretsResult> {
  const files = await listFiles(rootDir, dir)
  const findings: SecretFinding[] = []
  for (const file of files) {
    if (isEnvFile(file) && !includeEnvFiles) {
      continue
    }
    const shown = toPosix(relative(rootDir, file))
    const text = await readText(file, shown)
    if (text !== undefined) {
      findings.push(...scanEnvSecrets(shown, text))
    }
  }
  const relativeFiles = files.map((file) => toPosix(relative(rootDir, file)))
  const unignoredEnvFiles = findUnignoredEnvFiles(relativeFiles, await readGitignore(rootDir))
  return { findingCount: findings.length, findings, unignoredEnvFiles }
}

function summariseSecrets(result: ScanEnvSecretsResult): string {
  if (result.findingCount === 0 && result.unignoredEnvFiles.length === 0) {
    return 'No secrets found.'
  }
  return [
    `Found ${result.findingCount} potential secrets.`,
    ...result.findings.map((item) => `${item.file}:${item.line} ${item.rule} ${item.maskedValue}`),
    ...result.unignoredEnvFiles.map((file) => `${file} is not covered by .gitignore`),
  ].join('\n')
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === 'TimeoutError'
}

async function auditRoute(
  input: { url: string; timeoutMs: number },
  allowedOrigins: string | undefined,
  launchBrowser: LaunchBrowser,
): Promise<AuditWcagRouteResult> {
  const allowed = checkAuditUrl(input.url, allowedOrigins)
  if (!allowed.ok) {
    throw new ToolFailure(allowed.reason)
  }
  let browser: AuditBrowser
  try {
    browser = await launchBrowser()
  } catch {
    throw new ToolFailure('The browser could not be started. Run `npx playwright install chromium`.')
  }
  try {
    const page = await browser.newPage()
    try {
      await page.goto(allowed.url, { timeout: input.timeoutMs, waitUntil: 'load' })
    } catch (error) {
      if (isTimeout(error)) {
        throw new ToolFailure(`The page did not load within ${input.timeoutMs} ms`)
      }
      throw new ToolFailure('The page could not be opened')
    }
    if (!checkAuditUrl(page.url(), allowedOrigins).ok) {
      throw new ToolFailure('The page redirected to a URL that is not allowed')
    }
    let snapshot: string
    try {
      snapshot = await page.locator('body').ariaSnapshot({ timeout: input.timeoutMs })
    } catch {
      throw new ToolFailure('The accessibility tree could not be read')
    }
    const violations: RouteViolationItem[] = findRouteViolations(parseAriaSnapshot(snapshot))
    return { url: allowed.url, violationCount: violations.length, violations }
  } finally {
    await browser.close()
  }
}

function summariseRoute(result: AuditWcagRouteResult): string {
  if (result.violationCount === 0) {
    return `No accessibility violations found on ${result.url}.`
  }
  const lines = result.violations.map((item) => `${item.rule} ${item.role}${item.name ? ` "${item.name}"` : ''}: ${item.message}`)
  return [`Found ${result.violationCount} accessibility violations on ${result.url}:`, ...lines].join('\n')
}

const PROTECTED_SEGMENTS = new Set(['node_modules', '.git'])
const APPROVAL_KEY = 'approve'
const ApprovalSchema = z.object({
  approve: z.boolean().describe('true writes the change shown above; false leaves the file as it is'),
})

/** Resolves a patch target inside the root and refuses `.env*` files, `node_modules`, `.git` and links. */
async function resolvePatchTarget(rootDir: string, requested: string): Promise<{ full: string; shown: string }> {
  let full: string
  try {
    full = resolveInsideRoot(rootDir, requested)
  } catch (error) {
    if (error instanceof PathOutsideRootError) {
      throw new ToolFailure(error.message)
    }
    throw error
  }
  const shown = toPosix(relative(rootDir, full))
  if (shown === '' || shown.split('/').some((segment) => PROTECTED_SEGMENTS.has(segment))) {
    throw new ToolFailure('Files in node_modules or .git cannot be patched')
  }
  if (basename(full).startsWith('.env')) {
    throw new ToolFailure('.env files cannot be patched')
  }
  let info
  try {
    info = await lstat(full)
  } catch {
    throw new ToolFailure('The file was not found')
  }
  if (info.isSymbolicLink() || !info.isFile()) {
    throw new ToolFailure('Only a regular file can be patched')
  }
  if (info.size > MAX_FILE_BYTES) {
    throw new ToolFailure('The file is too large to patch')
  }
  return { full, shown }
}

/**
 * Whether the client can show an elicitation form. On the 2026-07-28 protocol the client declares its
 * capabilities in every request's envelope; on a 2025 connection they come from `initialize`.
 */
function clientCanElicit(server: McpServer, envelope: unknown): boolean {
  const declared: unknown =
    typeof envelope === 'object' && envelope !== null && CLIENT_CAPABILITIES_META_KEY in envelope
      ? Reflect.get(envelope, CLIENT_CAPABILITIES_META_KEY)
      : server.server.getClientCapabilities()
  return typeof declared === 'object' && declared !== null && Reflect.get(declared, 'elicitation') !== undefined
}

function hashOf(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

/** Turns a failure the model can act on into an `isError` result; anything else is a bug and propagates. */
function failureResult(error: unknown) {
  if (error instanceof ToolFailure) {
    return { isError: true, content: [{ type: 'text' as const, text: error.message }] }
  }
  throw error
}

export function createDevAgentServer(options: DevAgentServerOptions): McpServer {
  const { rootDir, launchBrowser = launchChromium, writeFileImpl = (path: string, text: string) => writeFile(path, text) } = options
  const allowedOrigins = 'allowedOrigins' in options ? options.allowedOrigins : process.env.AUDIT_ALLOWED_ORIGINS
  const server = new McpServer({ name: SERVER_INFO.name, version: SERVER_INFO.version })

  server.registerTool(
    'scan_env_secrets',
    {
      title: 'Scan for secrets',
      description:
        'Scan a directory for secret-looking values with regular expressions and a TypeScript AST rule, and list .env files that .gitignore does not cover. Reads text only and never runs the code. Values are masked.',
      inputSchema: ScanEnvSecretsInput,
      outputSchema: ScanEnvSecretsOutput,
      annotations: { readOnlyHint: true },
    },
    async ({ dir, includeEnvFiles }) => {
      try {
        const result = await scanSecrets(rootDir, dir, includeEnvFiles ?? false)
        const content = [{ type: 'text' as const, text: summariseSecrets(result) }]
        // Findings are reported as isError (decision D12) with the structured detail attached.
        const clean = result.findingCount === 0 && result.unignoredEnvFiles.length === 0
        return clean ? { content, structuredContent: result } : { isError: true, content, structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  server.registerTool(
    'audit_wcag_route',
    {
      title: 'Audit a page for accessibility',
      description:
        'Open a loopback or allowlisted page in a headless browser, read its accessibility tree with ariaSnapshot, and report unnamed buttons, links and images, skipped heading levels and more than one h1. The browser is always closed.',
      inputSchema: AuditWcagRouteInput,
      outputSchema: AuditWcagRouteOutput,
      annotations: { readOnlyHint: true },
    },
    async (input) => {
      try {
        const result = await auditRoute(input, allowedOrigins, launchBrowser)
        const content = [{ type: 'text' as const, text: summariseRoute(result) }]
        // Violations are reported as isError (decision D12) with the structured detail attached.
        return result.violationCount === 0
          ? { content, structuredContent: result }
          : { isError: true, content, structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  server.registerTool(
    'propose_a11y_patch',
    {
      title: 'Propose an accessibility patch',
      description:
        'Replace one exact text in one file inside the root to fix an accessibility problem. The unified diff is shown to the human, and the file is written only if the human accepts. Paths outside the root, .env files, node_modules and .git are refused.',
      inputSchema: ProposeA11yPatchInput,
      outputSchema: ProposeA11yPatchOutput,
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ path, find, replace, reason }, ctx) => {
      try {
        const target = await resolvePatchTarget(rootDir, path)
        const original = await readText(target.full, target.shown)
        if (original === undefined) {
          throw new ToolFailure('The file is binary or too large to patch')
        }
        let built
        try {
          built = buildUnifiedDiff({ path: target.shown, original, find, replace })
        } catch (error) {
          throw error instanceof DiffMatchError ? new ToolFailure(error.message) : error
        }
        // Fail closed: without elicitation there is no human to approve, so nothing is written.
        if (!clientCanElicit(server, ctx.mcpReq.envelope)) {
          throw new ToolFailure('This client cannot ask a human to approve the change, so nothing was written.')
        }

        const answer = inputResponse(ctx.mcpReq.inputResponses, APPROVAL_KEY)
        if (answer.kind === 'missing') {
          return inputRequired({
            inputRequests: {
              [APPROVAL_KEY]: inputRequired.elicit({
                message: `Apply this change to ${target.shown}?\nReason: ${reason}\n\n${built.diff}`,
                requestedSchema: ApprovalSchema,
              }),
            },
            requestState: hashOf(built.diff),
          })
        }
        // The diff is rebuilt on every round; the answer counts only for the diff the human saw.
        if (ctx.mcpReq.requestState?.() !== hashOf(built.diff)) {
          throw new ToolFailure('The file changed after the diff was shown, so nothing was written. Propose the change again.')
        }
        const approved = acceptedContent(ctx.mcpReq.inputResponses, APPROVAL_KEY, ApprovalSchema)?.approve === true
        if (approved) {
          await writeFileImpl(target.full, built.updated)
        }
        const result = { applied: approved, path: target.shown, diff: built.diff }
        const text = approved ? `Applied the change to ${target.shown}.` : `The human did not approve; ${target.shown} was not changed.`
        return { content: [{ type: 'text' as const, text }], structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  return server
}
