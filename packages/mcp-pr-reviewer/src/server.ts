import { execFile as nodeExecFile } from 'node:child_process'
import { McpServer } from '@modelcontextprotocol/server'
import { auditRoute, launchChromium, RouteAuditError } from '@uits3t/mcp-dev-agent'
import type { AuditWcagRouteResult, LaunchBrowser } from '@uits3t/mcp-dev-agent'
import * as z from 'zod/v4'
import { SERVER_INFO } from './index.ts'
import { getPrChanges, PrChangesError } from './lib/prChanges.ts'
import type { ExecFileFn, PrChanges } from './lib/prChanges.ts'
import { connectChromeDevtools, getWebVitals, WebVitalsError } from './lib/webVitals.ts'
import type { ConnectDevtools, WebVitals } from './lib/webVitals.ts'

export interface PrReviewerServerOptions {
  /** The repository checkout that `get_pr_changes` runs git in. */
  cwd: string
  /** Runs git. Defaults to `child_process.execFile`; tests inject a fake. */
  execFile?: ExecFileFn
  /** Comma-separated https origins the preview tools may open. Defaults to `AUDIT_ALLOWED_ORIGINS`. */
  allowedOrigins?: string
  /** Starts the audit browser. Defaults to headless Chromium from the dev agent. */
  launchBrowser?: LaunchBrowser
  /** Starts Chrome DevTools MCP. Defaults to `npx chrome-devtools-mcp@1.16.0` over stdio. */
  connectDevtools?: ConnectDevtools
}

const runExecFile: ExecFileFn = (file, args, options) =>
  new Promise((resolve, reject) => {
    nodeExecFile(file, [...args], { ...options, encoding: 'utf8', windowsHide: true }, (error, stdout) => {
      if (error) {
        reject(error)
      } else {
        resolve({ stdout })
      }
    })
  })

const Sha = z.string().describe('Full 40-character lowercase commit SHA')

export const GetPrChangesInput = z.strictObject({
  baseSha: Sha.describe('Base commit of the pull request (40 lowercase hex characters)'),
  headSha: Sha.describe('Head commit of the pull request (40 lowercase hex characters)'),
})

export const GetPrChangesOutput = z.object({
  baseSha: z.string(),
  headSha: z.string(),
  fileCount: z.number().int(),
  totalAdditions: z.number().int(),
  totalDeletions: z.number().int(),
  truncated: z.boolean(),
  files: z.array(
    z.object({
      status: z.enum(['added', 'modified', 'deleted', 'renamed', 'copied', 'type-changed', 'unknown']),
      path: z.string(),
      oldPath: z.string().optional(),
      additions: z.number().int().nullable(),
      deletions: z.number().int().nullable(),
    }),
  ),
})

const PreviewUrl = z.string().describe('Loopback http URL of the preview, or an https URL whose origin is in AUDIT_ALLOWED_ORIGINS')

export const AuditPreviewRouteInput = z.strictObject({
  url: PreviewUrl,
  timeoutMs: z.number().int().min(1000).max(30000).default(10000).describe('Navigation timeout in milliseconds'),
})

export const AuditPreviewRouteOutput = z.object({
  url: z.string(),
  violationCount: z.number().int(),
  violations: z.array(z.object({ rule: z.string(), role: z.string(), name: z.string().optional(), message: z.string() })),
})

export const GetWebVitalsInput = z.strictObject({ url: PreviewUrl })

export const GetWebVitalsOutput = z.object({
  url: z.string(),
  lcpMs: z.number().nullable(),
  cls: z.number().nullable(),
  inpMs: z.number().nullable(),
  inpReason: z.string().nullable(),
})

function summariseRoute(result: AuditWcagRouteResult): string {
  if (result.violationCount === 0) {
    return `No accessibility violations found on ${result.url}.`
  }
  const lines = result.violations.map((item) => `${item.rule} ${item.role}${item.name ? ` "${item.name}"` : ''}: ${item.message}`)
  return [`Found ${result.violationCount} accessibility violations on ${result.url}:`, ...lines].join('\n')
}

function summariseVitals(result: WebVitals): string {
  const show = (value: number | null, unit: string) => (value === null ? 'not measured' : `${value}${unit}`)
  return [
    `Web vitals for ${result.url} (lab trace):`,
    `LCP ${show(result.lcpMs, ' ms')}, CLS ${show(result.cls, '')}, INP ${show(result.inpMs, ' ms')}.`,
    ...(result.inpReason ? [result.inpReason] : []),
  ].join('\n')
}

function summariseChanges(result: PrChanges): string {
  const files = result.fileCount === 1 ? '1 file changed' : `${result.fileCount} files changed`
  const lines = result.files.map(
    (file) => `${file.status} ${file.oldPath ? `${file.oldPath} -> ` : ''}${file.path} (+${file.additions ?? 'bin'} -${file.deletions ?? 'bin'})`,
  )
  return [
    `${files}, +${result.totalAdditions} -${result.totalDeletions}${result.truncated ? ` (first ${result.files.length} listed)` : ''}.`,
    ...lines,
  ].join('\n')
}

/** Expected failures become `isError` results (D12); anything else is a bug and propagates. */
function failureResult(error: unknown) {
  if (error instanceof PrChangesError || error instanceof RouteAuditError || error instanceof WebVitalsError) {
    return { isError: true, content: [{ type: 'text' as const, text: error.message }] }
  }
  throw error
}

/** The PR reviewer's MCP server. Every tool is read-only. */
export function createPrReviewerServer(options: PrReviewerServerOptions): McpServer {
  const execFile = options.execFile ?? runExecFile
  const allowedOrigins = options.allowedOrigins ?? process.env.AUDIT_ALLOWED_ORIGINS
  const launchBrowser = options.launchBrowser ?? launchChromium
  const connectDevtools = options.connectDevtools ?? connectChromeDevtools
  const server = new McpServer(SERVER_INFO)

  server.registerTool(
    'get_pr_changes',
    {
      title: 'List the files a pull request changes',
      description:
        'Run git diff between the merge base of baseSha and headSha and the head. Returns each changed file with its status and line counts. Read only.',
      inputSchema: GetPrChangesInput,
      outputSchema: GetPrChangesOutput,
      annotations: { readOnlyHint: true },
    },
    async (input) => {
      try {
        const result = await getPrChanges(input, { execFile, cwd: options.cwd })
        return { content: [{ type: 'text' as const, text: summariseChanges(result) }], structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  server.registerTool(
    'audit_preview_route',
    {
      title: 'Audit a preview page for accessibility',
      description:
        'Open the preview URL in a headless browser, read its accessibility tree and report unnamed buttons, links and images, skipped heading levels and more than one h1. Read only.',
      inputSchema: AuditPreviewRouteInput,
      outputSchema: AuditPreviewRouteOutput,
      annotations: { readOnlyHint: true },
    },
    async (input) => {
      try {
        const result = await auditRoute(input, allowedOrigins, launchBrowser)
        const content = [{ type: 'text' as const, text: summariseRoute(result) }]
        // Violations are isError with the structured detail attached (D12).
        return result.violationCount === 0
          ? { content, structuredContent: result }
          : { isError: true, content, structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  server.registerTool(
    'get_web_vitals',
    {
      title: 'Measure the web vitals of a preview page',
      description:
        'Load the preview URL in Chrome DevTools with a performance trace and report LCP and CLS. INP needs an interaction, so it is null with a reason for a load trace. Read only.',
      inputSchema: GetWebVitalsInput,
      outputSchema: GetWebVitalsOutput,
      annotations: { readOnlyHint: true },
    },
    async ({ url }) => {
      try {
        const result = await getWebVitals(url, { connect: connectDevtools, allowedOrigins })
        return { content: [{ type: 'text' as const, text: summariseVitals(result) }], structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  return server
}
