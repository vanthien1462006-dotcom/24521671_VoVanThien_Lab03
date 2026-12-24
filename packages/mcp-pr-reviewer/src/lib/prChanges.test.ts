import { describe, expect, it, vi } from 'vitest'
import { getPrChanges, isSha, parseNameStatus, parseNumstat, PrChangesError } from './prChanges.ts'
import type { ExecFileFn } from './prChanges.ts'

const BASE = 'a'.repeat(40)
const HEAD = 'b'.repeat(40)

// `git diff -z` output: fields separated by NUL.
const NAME_STATUS = ['M', 'apps/web/src/App.tsx', 'A', 'docs/new file.md', 'D', 'old.txt', 'R087', 'src/a.ts', 'src/b.ts', ''].join('\0')
const NUMSTAT = ['3\t1\tapps/web/src/App.tsx', '10\t0\tdocs/new file.md', '0\t4\told.txt', '2\t2\t', 'src/a.ts', 'src/b.ts', '-\t-\tlogo.png', ''].join(
  '\0',
)

function fakeExec(outputs: { nameStatus?: string; numstat?: string; error?: Error } = {}) {
  const exec = vi.fn<ExecFileFn>((_file, args) => {
    if (outputs.error) {
      return Promise.reject(outputs.error)
    }
    return Promise.resolve({ stdout: args.includes('--numstat') ? (outputs.numstat ?? NUMSTAT) : (outputs.nameStatus ?? NAME_STATUS) })
  })
  return exec
}

describe('isSha', () => {
  it('accepts 40 lowercase hex characters only', () => {
    expect(isSha(BASE)).toBe(true)
    expect(isSha('A'.repeat(40))).toBe(false)
    expect(isSha('a'.repeat(39))).toBe(false)
    expect(isSha(`${'a'.repeat(39)};`)).toBe(false)
    expect(isSha('--output=x')).toBe(false)
  })
})

describe('parseNameStatus', () => {
  it('reads statuses, paths with spaces and renames', () => {
    expect(parseNameStatus(NAME_STATUS)).toEqual([
      { status: 'modified', path: 'apps/web/src/App.tsx' },
      { status: 'added', path: 'docs/new file.md' },
      { status: 'deleted', path: 'old.txt' },
      { status: 'renamed', path: 'src/b.ts', oldPath: 'src/a.ts' },
    ])
  })
})

describe('parseNumstat', () => {
  it('reads line counts, renames and binary files', () => {
    const counts = parseNumstat(NUMSTAT)
    expect(counts.get('apps/web/src/App.tsx')).toEqual({ additions: 3, deletions: 1 })
    expect(counts.get('src/b.ts')).toEqual({ additions: 2, deletions: 2 })
    expect(counts.get('logo.png')).toEqual({ additions: null, deletions: null })
  })
})

describe('getPrChanges', () => {
  it('runs git with argument arrays only, never a shell string', async () => {
    const exec = fakeExec()
    await getPrChanges({ baseSha: BASE, headSha: HEAD }, { execFile: exec, cwd: '/repo' })
    expect(exec).toHaveBeenCalledTimes(2)
    for (const [file, args, options] of exec.mock.calls) {
      expect(file).toBe('git')
      expect(Array.isArray(args)).toBe(true)
      expect(args).toContain(`${BASE}...${HEAD}`)
      expect(args.at(-1)).toBe('--')
      expect(options.cwd).toBe('/repo')
    }
    expect(exec.mock.calls.map(([, args]) => args.find((arg) => arg === '--name-status' || arg === '--numstat'))).toEqual([
      '--name-status',
      '--numstat',
    ])
  })

  it('joins statuses with line counts and adds totals', async () => {
    const result = await getPrChanges({ baseSha: BASE, headSha: HEAD }, { execFile: fakeExec(), cwd: '/repo' })
    expect(result).toMatchObject({ baseSha: BASE, headSha: HEAD, fileCount: 4, totalAdditions: 15, totalDeletions: 7, truncated: false })
    expect(result.files[3]).toEqual({ status: 'renamed', path: 'src/b.ts', oldPath: 'src/a.ts', additions: 2, deletions: 2 })
  })

  it('refuses a bad SHA before running git', async () => {
    const exec = fakeExec()
    await expect(getPrChanges({ baseSha: 'HEAD~1', headSha: HEAD }, { execFile: exec, cwd: '/repo' })).rejects.toBeInstanceOf(
      PrChangesError,
    )
    expect(exec).not.toHaveBeenCalled()
  })

  it('turns a git failure into a PrChangesError with advice and no git output', async () => {
    const exec = fakeExec({ error: new Error('fatal: bad revision /home/runner/secret-path') })
    const failure = getPrChanges({ baseSha: BASE, headSha: HEAD }, { execFile: exec, cwd: '/repo' })
    await expect(failure).rejects.toThrow(/fetch-depth: 0/)
    await expect(failure).rejects.not.toThrow(/secret-path/)
  })

  it('caps the file list and says so', async () => {
    const many = Array.from({ length: 5 }, (_, index) => ['M', `f${index}.ts`]).flat()
    const result = await getPrChanges(
      { baseSha: BASE, headSha: HEAD },
      { execFile: fakeExec({ nameStatus: [...many, ''].join('\0'), numstat: '' }), cwd: '/repo', maxFiles: 3 },
    )
    expect(result.fileCount).toBe(5)
    expect(result.files).toHaveLength(3)
    expect(result.truncated).toBe(true)
  })
})
