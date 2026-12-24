import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { SERVER_INFO } from './index.ts'
import { PathOutsideRootError, resolveInsideRoot } from './lib/resolveInsideRoot.ts'
import { findUnignoredEnvFiles, scanText } from './lib/scanEnvLeaks.ts'
import { scanWcagButtons } from './lib/scanWcagButtons.ts'

const SKIPPED_DIRECTORIES = new Set(['node_modules', '.git', 'dist', 'coverage'])
const MAX_FILES = 5000
const MAX_FILE_BYTES = 1024 * 1024
const JSX_FILE = /\.(tsx|[cm]?jsx?)$/

export interface AuditServerOptions {
  /** Every path a tool receives is resolved inside this directory. */
  rootDir: string
  /** Reads one file. Defaults to `fs.readFile`; tests inject a reader that fails. */
  readFileImpl?: (path: string) => Promise<Buffer>
}

const FindingSchema = z.object({
  file: z.string().describe('Path relative to the server root, with forward slashes'),
  line: z.number().int().describe('1-based line number'),
  rule: z.string().describe('Rule id, for example aws-access-key'),
  maskedValue: z.string().describe('At most four leading characters of the match, then ***'),
})

const CheckEnvLeaksInput = z.object({
  dir: z.string().describe('Directory to scan, relative to the server root (use "." for the root itself)'),
})

const CheckEnvLeaksOutput = z.object({
  clean: z.boolean(),
  filesScanned: z.number().int(),
  findings: z.array(FindingSchema),
})

const ViolationSchema = z.object({
  file: z.string().describe('Path relative to the server root, with forward slashes'),
  line: z.number().int().describe('1-based line of the opening tag'),
  rule: z.enum(['clickable-non-button', 'button-without-name', 'button-without-type']),
  message: z.string().describe('What is wrong and how to fix it'),
})

const AuditWcagInput = z.object({
  dir: z.string().describe('Directory to audit, relative to the server root (use "." for the root itself)'),
})

const AuditWcagOutput = z.object({
  violationCount: z.number().int(),
  violations: z.array(ViolationSchema),
})

/** A failure the model can understand and act on. It becomes an `isError` result, never a crash. */
class ToolFailure extends Error {}

function toPosix(path: string): string {
  return path.split('\\').join('/')
}

async function collectFiles(directory: string): Promise<string[]> {
  const files: string[] = []
  const pending = [directory]
  while (pending.length > 0) {
    const current = pending.pop()
    if (current === undefined) {
      break
    }
    const entries = await readdir(current, { withFileTypes: true })
    for (const entry of entries) {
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

async function readGitignore(rootDir: string): Promise<string> {
  try {
    return await readFile(join(rootDir, '.gitignore'), 'utf8')
  } catch {
    return ''
  }
}

/** Lists the files under `requested`, refusing anything outside the root. */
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

  let info
  try {
    info = await stat(directory)
  } catch {
    throw new ToolFailure('The directory was not found')
  }
  if (!info.isDirectory()) {
    throw new ToolFailure('The path is not a directory')
  }

  try {
    return await collectFiles(directory)
  } catch (error) {
    if (error instanceof ToolFailure) {
      throw error
    }
    throw new ToolFailure('The directory could not be read')
  }
}

/** The file's text, or `undefined` when it is too large or binary to scan. */
async function readText(
  file: string,
  shown: string,
  readFileImpl: (path: string) => Promise<Buffer>,
): Promise<string | undefined> {
  let buffer: Buffer
  try {
    if ((await stat(file)).size > MAX_FILE_BYTES) {
      return undefined
    }
    buffer = await readFileImpl(file)
  } catch {
    throw new ToolFailure(`A file could not be read: ${shown}`)
  }
  return buffer.includes(0) ? undefined : buffer.toString('utf8')
}

async function scanDirectory(
  rootDir: string,
  requested: string,
  readFileImpl: (path: string) => Promise<Buffer>,
) {
  const files = await listFiles(rootDir, requested)

  const findings: Array<z.infer<typeof FindingSchema>> = []
  let filesScanned = 0
  for (const file of files) {
    const shown = toPosix(relative(rootDir, file))
    const text = await readText(file, shown, readFileImpl)
    if (text === undefined) {
      continue
    }
    filesScanned += 1
    findings.push(...scanText(shown, text))
  }

  const relativeFiles = files.map((file) => toPosix(relative(rootDir, file)))
  for (const envFile of findUnignoredEnvFiles(relativeFiles, await readGitignore(rootDir))) {
    findings.push({ file: envFile, line: 1, rule: 'unignored-env-file', maskedValue: '***' })
  }

  return { clean: findings.length === 0, filesScanned, findings }
}

function summarise(result: { filesScanned: number; findings: Array<z.infer<typeof FindingSchema>> }): string {
  if (result.findings.length === 0) {
    return `No leaks found in ${result.filesScanned} files.`
  }
  const lines = result.findings.map((item) => `${item.file}:${item.line} ${item.rule} ${item.maskedValue}`)
  return [`Found ${result.findings.length} potential leaks in ${result.filesScanned} files scanned:`, ...lines].join('\n')
}

async function auditDirectory(
  rootDir: string,
  requested: string,
  readFileImpl: (path: string) => Promise<Buffer>,
) {
  const violations: Array<z.infer<typeof ViolationSchema>> = []
  let filesScanned = 0
  for (const file of await listFiles(rootDir, requested)) {
    if (!JSX_FILE.test(file)) {
      continue
    }
    const shown = toPosix(relative(rootDir, file))
    const text = await readText(file, shown, readFileImpl)
    if (text === undefined) {
      continue
    }
    filesScanned += 1
    violations.push(...scanWcagButtons(shown, text))
  }
  return { filesScanned, result: { violationCount: violations.length, violations } }
}

function summariseViolations(filesScanned: number, violations: Array<z.infer<typeof ViolationSchema>>): string {
  if (violations.length === 0) {
    return `No button accessibility violations found in ${filesScanned} files.`
  }
  const lines = violations.map((item) => `${item.file}:${item.line} ${item.rule} ${item.message}`)
  return [`Found ${violations.length} button accessibility violations in ${filesScanned} files scanned:`, ...lines].join('\n')
}

/** Turns a failure the model can act on into an `isError` result; anything else is a bug and propagates. */
function failureResult(error: unknown) {
  if (error instanceof ToolFailure) {
    return { isError: true, content: [{ type: 'text' as const, text: error.message }] }
  }
  throw error
}

export function createAuditServer(options: AuditServerOptions): McpServer {
  const { rootDir, readFileImpl = (path: string) => readFile(path) } = options
  const server = new McpServer({ name: SERVER_INFO.name, version: SERVER_INFO.version })

  server.registerTool(
    'check_env_leaks',
    {
      title: 'Check for leaked secrets',
      description:
        'Scan a directory for secret-looking values (keys, tokens, private key headers, cloud URLs) and for .env files that .gitignore does not cover. Reads text only and never runs the code. Matches are masked.',
      inputSchema: CheckEnvLeaksInput,
      outputSchema: CheckEnvLeaksOutput,
      annotations: { readOnlyHint: true },
    },
    async ({ dir }) => {
      try {
        const result = await scanDirectory(rootDir, dir, readFileImpl)
        const text = summarise(result)
        // Findings are reported as isError (decision D12) with the structured detail attached.
        return result.clean
          ? { content: [{ type: 'text' as const, text }], structuredContent: result }
          : { isError: true, content: [{ type: 'text' as const, text }], structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  server.registerTool(
    'audit_wcag_buttons',
    {
      title: 'Audit buttons for accessibility',
      description:
        'Scan the JSX files of a directory for clickable elements that are not buttons, buttons without an accessible name and buttons without a type. Parses the source and never runs it.',
      inputSchema: AuditWcagInput,
      outputSchema: AuditWcagOutput,
      annotations: { readOnlyHint: true },
    },
    async ({ dir }) => {
      try {
        const { filesScanned, result } = await auditDirectory(rootDir, dir, readFileImpl)
        const content = [{ type: 'text' as const, text: summariseViolations(filesScanned, result.violations) }]
        // Violations are reported as isError (decision D12) with the structured detail attached.
        return result.violationCount === 0
          ? { content, structuredContent: result }
          : { isError: true, content, structuredContent: result }
      } catch (error) {
        return failureResult(error)
      }
    },
  )

  return server
}
