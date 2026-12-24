/** Runs a program with an argument array (never a shell), as `child_process.execFile` does. */
export type ExecFileFn = (
  file: string,
  args: readonly string[],
  options: { cwd: string; maxBuffer: number },
) => Promise<{ stdout: string }>

export type FileStatus = 'added' | 'modified' | 'deleted' | 'renamed' | 'copied' | 'type-changed' | 'unknown'

export interface PrFileChange {
  status: FileStatus
  path: string
  oldPath?: string
  /** `null` for a binary file. */
  additions: number | null
  deletions: number | null
}

export interface PrChanges {
  baseSha: string
  headSha: string
  fileCount: number
  totalAdditions: number
  totalDeletions: number
  /** True when `files` holds only the first `maxFiles` entries. */
  truncated: boolean
  files: PrFileChange[]
}

/** A failure the model can act on. Its message never contains git's own output. */
export class PrChangesError extends Error {
  override name = 'PrChangesError'
}

const SHA = /^[0-9a-f]{40}$/
const DEFAULT_MAX_FILES = 300
const MAX_BUFFER = 8 * 1024 * 1024

export function isSha(value: string): boolean {
  return SHA.test(value)
}

const STATUS_BY_LETTER: Record<string, FileStatus> = {
  A: 'added',
  M: 'modified',
  D: 'deleted',
  R: 'renamed',
  C: 'copied',
  T: 'type-changed',
}

/** Parses `git diff --name-status -z`: `M\0path\0` or `R087\0old\0new\0`. */
export function parseNameStatus(text: string): Array<Pick<PrFileChange, 'status' | 'path' | 'oldPath'>> {
  const fields = text.split('\0')
  const entries: Array<Pick<PrFileChange, 'status' | 'path' | 'oldPath'>> = []
  let index = 0
  while (index < fields.length) {
    const code = fields[index] ?? ''
    if (code === '') {
      index += 1
      continue
    }
    const status = STATUS_BY_LETTER[code.charAt(0)] ?? 'unknown'
    if (status === 'renamed' || status === 'copied') {
      entries.push({ status, path: fields[index + 2] ?? '', oldPath: fields[index + 1] ?? '' })
      index += 3
    } else {
      entries.push({ status, path: fields[index + 1] ?? '' })
      index += 2
    }
  }
  return entries
}

function toCount(value: string): number | null {
  return value === '-' ? null : Number.parseInt(value, 10)
}

/** Parses `git diff --numstat -z`: `3\t1\tpath\0`, or `2\t2\t\0old\0new\0` for a rename. Keyed by the new path. */
export function parseNumstat(text: string): Map<string, { additions: number | null; deletions: number | null }> {
  const fields = text.split('\0')
  const counts = new Map<string, { additions: number | null; deletions: number | null }>()
  let index = 0
  while (index < fields.length) {
    const field = fields[index] ?? ''
    const [added = '', deleted = '', path = ''] = field.split('\t')
    if (field === '') {
      index += 1
      continue
    }
    const count = { additions: toCount(added), deletions: toCount(deleted) }
    if (path === '') {
      counts.set(fields[index + 2] ?? '', count)
      index += 3
    } else {
      counts.set(path, count)
      index += 1
    }
  }
  return counts
}

export interface PrChangesDeps {
  execFile: ExecFileFn
  /** The repository checkout. */
  cwd: string
  maxFiles?: number
}

/**
 * Lists the files a pull request changes: `git diff` between the merge base of the two
 * commits and the head (`base...head`, what GitHub shows as "Files changed").
 */
export async function getPrChanges(
  { baseSha, headSha }: { baseSha: string; headSha: string },
  { execFile, cwd, maxFiles = DEFAULT_MAX_FILES }: PrChangesDeps,
): Promise<PrChanges> {
  if (!isSha(baseSha) || !isSha(headSha)) {
    throw new PrChangesError('baseSha and headSha must each be a full 40-character lowercase commit SHA')
  }
  const range = `${baseSha}...${headSha}`
  const run = (mode: '--name-status' | '--numstat') =>
    execFile('git', ['diff', '--no-color', '--no-ext-diff', '-M', mode, '-z', range, '--'], { cwd, maxBuffer: MAX_BUFFER })
  let nameStatus: string
  let numstat: string
  try {
    nameStatus = (await run('--name-status')).stdout
    numstat = (await run('--numstat')).stdout
  } catch {
    throw new PrChangesError(
      'git could not compare the two commits. Check out the full history (actions/checkout with fetch-depth: 0) and check both SHAs.',
    )
  }
  const counts = parseNumstat(numstat)
  const all: PrFileChange[] = parseNameStatus(nameStatus).map((entry) => ({
    ...entry,
    ...(counts.get(entry.path) ?? { additions: null, deletions: null }),
  }))
  const sum = (pick: (file: PrFileChange) => number | null) => all.reduce((total, file) => total + (pick(file) ?? 0), 0)
  return {
    baseSha,
    headSha,
    fileCount: all.length,
    totalAdditions: sum((file) => file.additions),
    totalDeletions: sum((file) => file.deletions),
    truncated: all.length > maxFiles,
    files: all.slice(0, maxFiles),
  }
}
