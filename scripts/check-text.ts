/**
 * The repository's text and secret checks (C1-C8 of TASK_DECOMPOSITION.md 9.8),
 * C9: the MCP v1 SDK is not installed (no lockfile entry), and
 * C10: every `npm run` command written in AGENTS.md exists (D40).
 *
 * It reads tracked and untracked files, skips ignored ones, and only ever reads
 * text. This file is scanned too, so patterns are written not to match themselves.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface SourceFile {
  /** Path from the repository root, with forward slashes. */
  path: string
  content: string
}

export interface Violation {
  file: string
  line: number
  rule: string
  match: string
}

interface LineRule {
  rule: string
  include: readonly string[]
  exclude?: readonly string[]
  /** Returns the text to report for this line, or undefined when the line is fine. */
  find: (line: string) => string | undefined
}

const TEST_FILES = ['*.test.ts', '*.test.tsx']
const WEB_TSX = ['apps/web/src/*.tsx']
const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1', 'www.w3.org'])
const SECRET_PATTERN =
  /AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|cloudinary:\/\/[^ ]+:[^ ]+@|AIza[0-9A-Za-z_-]{35}|sk_live_[0-9a-zA-Z]{16,}/

function firstMatch(pattern: RegExp): LineRule['find'] {
  return (line) => pattern.exec(line)?.[0]
}

/** Judges every URL on the line by its own host, so an allowed one cannot hide another. */
function findInsecureUrl(line: string): string | undefined {
  for (const match of line.matchAll(/http:\/\/([A-Za-z0-9][^/\s'"`:?#)]*)/g)) {
    if (!ALLOWED_HOSTS.has(match[1] ?? '')) {
      return match[0]
    }
  }
  return undefined
}

/** A secret is reported by its first four characters only. */
function findSecret(line: string): string | undefined {
  const match = SECRET_PATTERN.exec(line)?.[0]
  return match === undefined ? undefined : `${match.slice(0, 4)}***`
}

const LINE_RULES: readonly LineRule[] = [
  { rule: 'C1', include: WEB_TSX, find: firstMatch(/<div/) },
  {
    rule: 'C2',
    include: ['apps/*/src/*', 'packages/*/src/*', 'tests/*', '.github/*'],
    exclude: TEST_FILES,
    find: findInsecureUrl,
  },
  {
    rule: 'C3',
    include: ['apps/*/src/*', 'packages/*/src/*', 'packages/*/agent/*'],
    find: firstMatch(
      /ReactDOM\.render|gridfs|multer-gridfs|from 'form-data'|herokuapp\.com|server\.tool\(|SSEServerTransport|maxSteps|accessibility\.snapshot|isLoopFinished|window\.(alert|confirm|prompt)|\balert\(|dangerouslySetInnerHTML|innerHTML|React\.FC|import \* as React|@modelcontextprotocol\/sdk|firebase\/compat|useNewUrlParser|useUnifiedTopology/,
    ),
  },
  { rule: 'C4', include: ['*.ts', '*.tsx'], find: firstMatch(/(?::|\bas) any\b|<any[>]|@ts-[i]gnore/) },
  {
    rule: 'C5',
    include: ['apps/web/src/*.css'],
    exclude: ['apps/web/src/styles/tokens.css'],
    find: firstMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/),
  },
  {
    rule: 'C6',
    include: ['apps/*/src/*.ts', 'apps/*/src/*.tsx', 'packages/*/src/*.ts'],
    exclude: TEST_FILES,
    find: firstMatch(/console\.log|process\.stdout\.write/),
  },
  { rule: 'C7', include: ['*'], find: findSecret },
  { rule: 'C8', include: WEB_TSX, find: firstMatch(/key=\{(i|idx|index)\}/) },
]

/** Matches like a git pathspec: `*` also crosses `/`, and the pattern starts at the root. */
export function matchesPathspec(
  path: string,
  include: readonly string[],
  exclude: readonly string[] = [],
): boolean {
  const matches = (pattern: string): boolean => {
    const source = pattern
      .split('*')
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')
    return new RegExp(`^${source}$`).test(path)
  }
  return include.some(matches) && !exclude.some(matches)
}

/** C7 by file name: a committed env file, service account or PEM file is a leak whatever it holds. */
function isSecretFileName(path: string): boolean {
  const isEnvFile = /(^|\/)\.env($|\.)/.test(path) && !path.endsWith('.env.example')
  return isEnvFile || /service-account.*\.json$|\.pem$/i.test(path)
}

export function checkFiles(files: readonly SourceFile[]): Violation[] {
  const violations: Violation[] = []
  for (const { path, content } of files) {
    if (isSecretFileName(path)) {
      violations.push({ file: path, line: 1, rule: 'C7', match: 'secret file name' })
    }
    if (content.includes('\u0000')) {
      continue // binary
    }
    const rules = LINE_RULES.filter((rule) => matchesPathspec(path, rule.include, rule.exclude))
    content.split(/\r?\n/).forEach((line, index) => {
      for (const { rule, find } of rules) {
        const match = find(line)
        if (match !== undefined) {
          violations.push({ file: path, line: index + 1, rule, match })
        }
      }
    })
  }
  return violations
}

export function checkAgentsCommands(
  agentsText: string,
  scripts: Readonly<Record<string, unknown>>,
): Violation[] {
  const violations: Violation[] = []
  agentsText.split(/\r?\n/).forEach((line, index) => {
    for (const match of line.matchAll(/npm run ([A-Za-z0-9][A-Za-z0-9:_-]*)/g)) {
      if (!Object.hasOwn(scripts, match[1] ?? '')) {
        violations.push({ file: 'AGENTS.md', line: index + 1, rule: 'C10', match: match[0] })
      }
    }
  })
  return violations
}

/** An installed copy of the v1 SDK, at the top level or nested, as a lockfile `packages` key. */
const V1_SDK_ENTRY = /"(?:[^"]*\/)?node_modules\/@modelcontextprotocol\/sdk"\s*:/

/**
 * C9 (D29): `@modelcontextprotocol/sdk` never enters `package-lock.json`. Only an installed
 * package key counts; an optional peer declaration that names the SDK is not an install.
 */
export function checkLockfile(lockText: string): Violation[] {
  const violations: Violation[] = []
  lockText.split(/\r?\n/).forEach((line, index) => {
    const match = V1_SDK_ENTRY.exec(line)
    if (match) {
      violations.push({ file: 'package-lock.json', line: index + 1, rule: 'C9', match: match[0].replace(/\s*:$/, '') })
    }
  })
  return violations
}

export function formatViolation({ file, line, rule, match }: Violation): string {
  return `${file}:${line} ${rule} ${match}`
}

/** A file that is tracked but gone from disk keeps its name check. Any other read error stops the run. */
function readText(path: string): string {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return ''
    }
    throw error
  }
}

function listRepositoryFiles(rootDir: string): SourceFile[] {
  const output = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: rootDir,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const paths = [...new Set(output.split('\0').filter((path) => path !== ''))]
  return paths.map((path) => ({ path, content: readText(join(rootDir, path)) }))
}

function readScripts(files: readonly SourceFile[]): Record<string, unknown> {
  const manifest = files.find((file) => file.path === 'package.json')
  const parsed: unknown = manifest === undefined ? {} : JSON.parse(manifest.content)
  if (typeof parsed !== 'object' || parsed === null || !('scripts' in parsed)) {
    return {}
  }
  const { scripts } = parsed
  return typeof scripts === 'object' && scripts !== null ? { ...scripts } : {}
}

/** Runs every check on the git repository at `rootDir`. Throws when git cannot list the files. */
export function checkRepository(rootDir: string): Violation[] {
  const files = listRepositoryFiles(rootDir)
  const agents = files.find((file) => file.path === 'AGENTS.md')
  const lockfile = files.find((file) => file.path === 'package-lock.json')
  return [
    ...checkFiles(files),
    ...(lockfile === undefined ? [] : checkLockfile(lockfile.content)),
    ...(agents === undefined ? [] : checkAgentsCommands(agents.content, readScripts(files))),
  ]
}

function isMain(): boolean {
  const entry = process.argv[1]
  return entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)
}

if (isMain()) {
  const violations = checkRepository(fileURLToPath(new URL('..', import.meta.url)))
  for (const violation of violations) {
    console.error(formatViolation(violation))
  }
  if (violations.length > 0) {
    console.error(`Text checks failed: ${violations.length} violation(s).`)
    process.exitCode = 1
  } else {
    console.log('Text checks passed.')
  }
}
