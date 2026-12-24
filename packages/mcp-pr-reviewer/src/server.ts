import { execFile as nodeExecFile } from 'node:child_process'
import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { SERVER_INFO } from './index.ts'
import { getPrChanges, PrChangesError } from './lib/prChanges.ts'
import type { ExecFileFn, PrChanges } from './lib/prChanges.ts'

export interface PrReviewerServerOptions {
  /** The repository checkout that `get_pr_changes` runs git in. */
  cwd: string
  /** Runs git. Defaults to `child_process.execFile`; tests inject a fake. */
  execFile?: ExecFileFn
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
  if (error instanceof PrChangesError) {
    return { isError: true, content: [{ type: 'text' as const, text: error.message }] }
  }
  throw error
}

/** The PR reviewer's MCP server. Every tool is read-only. */
export function createPrReviewerServer(options: PrReviewerServerOptions): McpServer {
  const execFile = options.execFile ?? runExecFile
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

  return server
}
