import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyEditsToText, ApplyPatchInput, applyPatchTool, checkPatchPath, patchFile } from './applyEdits.ts'

describe('applyEditsToText', () => {
  it('replaces exactly one match', () => {
    expect(applyEditsToText('<button>Go</button>', { find: '<button>', replace: '<button type="button">' })).toEqual({
      ok: true,
      text: '<button type="button">Go</button>',
    })
  })

  it('refuses when nothing matches', () => {
    expect(applyEditsToText('abc', { find: 'xyz', replace: 'q' })).toEqual({ ok: false, reason: 'no-match' })
  })

  it('refuses when more than one place matches', () => {
    expect(applyEditsToText('a a', { find: 'a', replace: 'b' })).toEqual({ ok: false, reason: 'multiple-matches' })
  })

  it('refuses an empty find string', () => {
    expect(applyEditsToText('abc', { find: '', replace: 'x' })).toEqual({ ok: false, reason: 'empty-find' })
  })

  it('treats find and replace as plain text, not as a pattern or a replacement template', () => {
    expect(applyEditsToText('cost (a+b)', { find: '(a+b)', replace: '$&$1' })).toEqual({ ok: true, text: 'cost $&$1' })
  })

  it('counts overlapping candidates as multiple matches', () => {
    expect(applyEditsToText('aaa', { find: 'aa', replace: 'b' })).toEqual({ ok: false, reason: 'multiple-matches' })
  })
})

describe('checkPatchPath', () => {
  const root = resolve('/srv/project')

  it('accepts an ordinary source file inside the root', () => {
    expect(checkPatchPath(root, 'src/App.tsx')).toEqual({ ok: true, path: resolve(root, 'src', 'App.tsx') })
  })

  it('refuses paths outside the root', () => {
    expect(checkPatchPath(root, '../x.ts').ok).toBe(false)
    expect(checkPatchPath(root, resolve('/etc/passwd')).ok).toBe(false)
  })

  it('refuses .env files but not .env.example', () => {
    for (const name of ['.env', '.env.local', 'apps/api/.env.production']) {
      expect(checkPatchPath(root, name), name).toEqual({ ok: false, reason: 'protected-path' })
    }
    expect(checkPatchPath(root, '.env.example').ok).toBe(true)
  })

  it('refuses anything under node_modules or .git', () => {
    expect(checkPatchPath(root, 'node_modules/pkg/index.js')).toEqual({ ok: false, reason: 'protected-path' })
    expect(checkPatchPath(root, 'apps/web/node_modules/x.js')).toEqual({ ok: false, reason: 'protected-path' })
    expect(checkPatchPath(root, '.git/config')).toEqual({ ok: false, reason: 'protected-path' })
  })
})

describe('applyPatchTool', () => {
  let root: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'apply-patch-test-'))
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  function run(input: { path: string; find: string; replace: string }) {
    return patchFile(root, input)
  }

  it('is a tool with a Zod input schema that requires path, find and replace', () => {
    const patch = applyPatchTool({ rootDir: root })
    expect(patch.inputSchema).toBeDefined()
    expect(patch.execute).toBeTypeOf('function')
    expect(ApplyPatchInput.safeParse({ path: 'a.ts', find: 'a', replace: 'b' }).success).toBe(true)
    expect(ApplyPatchInput.safeParse({ path: 'a.ts', find: 'a' }).success).toBe(false)
    expect(ApplyPatchInput.safeParse({ path: 5, find: 'a', replace: 'b' }).success).toBe(false)
  })

  it('edits the file when exactly one match exists', async () => {
    await writeFile(join(root, 'a.html'), '<button>Save</button>\n')
    const result = await run({ path: 'a.html', find: '<button>', replace: '<button type="button">' })
    expect(result.applied).toBe(true)
    expect(await readFile(join(root, 'a.html'), 'utf8')).toBe('<button type="button">Save</button>\n')
  })

  it('leaves the file untouched when the match is not unique', async () => {
    await writeFile(join(root, 'a.html'), '<b></b><b></b>')
    const result = await run({ path: 'a.html', find: '<b>', replace: '<i>' })
    expect(result.applied).toBe(false)
    expect(await readFile(join(root, 'a.html'), 'utf8')).toBe('<b></b><b></b>')
  })

  it('refuses .env, node_modules and outside paths without touching them', async () => {
    await writeFile(join(root, '.env'), 'PORT=1\n')
    await mkdir(join(root, 'node_modules'))
    await writeFile(join(root, 'node_modules', 'x.js'), 'a')
    for (const path of ['.env', 'node_modules/x.js', '../escape.txt']) {
      const result = await run({ path, find: 'a', replace: 'b' })
      expect(result.applied, path).toBe(false)
      expect(result.message, path).not.toContain(root)
    }
    expect(await readFile(join(root, '.env'), 'utf8')).toBe('PORT=1\n')
    expect(await readFile(join(root, 'node_modules', 'x.js'), 'utf8')).toBe('a')
  })

  it('reports a missing file as a refusal, not a thrown error', async () => {
    const result = await run({ path: 'nope.ts', find: 'a', replace: 'b' })
    expect(result).toMatchObject({ applied: false })
    expect(result.message).not.toMatch(/ENOENT|\bat\s+\S+\s+\(/)
  })

  it('refuses a path whose real location is outside the root (symbolic link)', async () => {
    // Creating symbolic links needs privileges on some systems, so the real path lookup is injected.
    const outside = resolve(root, '..', 'outside-target.txt')
    await writeFile(join(root, 'link.txt'), 'secret')
    const fakeRealpath = async (path: string) => (path.endsWith('link.txt') ? outside : path)

    const result = await patchFile(root, { path: 'link.txt', find: 'secret', replace: 'changed' }, fakeRealpath)

    expect(result.applied).toBe(false)
    expect(result.message).toBe('The path is outside the allowed root')
    expect(await readFile(join(root, 'link.txt'), 'utf8')).toBe('secret')
  })

  it('refuses a link that resolves to a protected file inside the root', async () => {
    await writeFile(join(root, 'link.txt'), 'PORT=1')
    const fakeRealpath = async (path: string) => (path.endsWith('link.txt') ? join(path, '..', '.env') : path)
    const result = await patchFile(root, { path: 'link.txt', find: 'PORT=1', replace: 'PORT=2' }, fakeRealpath)
    expect(result.applied).toBe(false)
    expect(await readFile(join(root, 'link.txt'), 'utf8')).toBe('PORT=1')
  })
})
