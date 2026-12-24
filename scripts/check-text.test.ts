import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { checkAgentsCommands, checkFiles, checkLockfile, checkRepository, formatViolation, matchesPathspec } from './check-text.ts'
import type { SourceFile } from './check-text.ts'

// Anything that looks like a secret or a banned snippet is assembled at run time,
// so this file does not trip the repository's own text checks.
const anyType = [': ', 'any'].join('')
const asAny = ['value as ', 'any'].join('')
const tsIgnore = ['// @ts-', 'ignore'].join('')
const awsKey = ['AKIA', 'ABCDEFGH', 'IJKLMNOP'].join('')
const pemHeader = ['-----BEGIN ', 'RSA PRIVATE', ' KEY-----'].join('')
const cloudinaryUrl = ['cloudinary', '://', 'a1b2c3d4e5', ':', 'zyxwvutsrq0987', '@', 'demo'].join('')
const googleKey = ['AI', 'za', 'SyA1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q'].join('')
const liveKey = ['sk', '_live_', 'abcdefghijklmnop1234'].join('')
const herokuHost = ['my-app', '.herokuapp', '.com'].join('')
const oldRender = ['ReactDOM', '.render'].join('')
const sdkImport = ['@modelcontextprotocol', '/sdk'].join('')
const toolCall = ['server', '.tool('].join('')
const maxStepsWord = ['max', 'Steps'].join('')
const div = ['<', 'div'].join('')

function file(path: string, content: string): SourceFile {
  return { path, content }
}

function rulesOf(files: SourceFile[]): string[] {
  return checkFiles(files).map((violation) => `${violation.rule}:${violation.file}:${violation.line}`)
}

describe('matchesPathspec', () => {
  it('lets * match across directory separators, as git pathspecs do', () => {
    expect(matchesPathspec('apps/web/src/components/Card.tsx', ['apps/web/src/*.tsx'])).toBe(true)
    expect(matchesPathspec('apps/web/src/App.tsx', ['apps/*/src/*'])).toBe(true)
    expect(matchesPathspec('apps/web/index.html', ['apps/web/src/*.tsx'])).toBe(false)
  })

  it('anchors at the repository root', () => {
    expect(matchesPathspec('other/apps/web/src/App.tsx', ['apps/web/src/*.tsx'])).toBe(false)
    expect(matchesPathspec('deep/er/file.ts', ['*.ts'])).toBe(true)
  })

  it('honours exclusions', () => {
    expect(matchesPathspec('a/src/x.test.ts', ['*.ts'], ['*.test.ts'])).toBe(false)
    expect(matchesPathspec('a/src/x.ts', ['*.ts'], ['*.test.ts'])).toBe(true)
  })

  it('treats regular expression characters in a pattern as plain text', () => {
    expect(matchesPathspec('a.b/c.ts', ['a.b/*'])).toBe(true)
    expect(matchesPathspec('aXb/c.ts', ['a.b/*'])).toBe(false)
  })
})

describe('C1 no div in web components', () => {
  it('flags a div in an apps/web tsx file with its line number', () => {
    expect(rulesOf([file('apps/web/src/A.tsx', `export const A = () => (\n  ${div} />\n)\n`)])).toEqual(['C1:apps/web/src/A.tsx:2'])
  })
  it('ignores other folders and non-tsx files', () => {
    expect(rulesOf([file('apps/api/src/a.ts', div), file('apps/web/index.html', `${div} id="root">`)])).toEqual([])
  })
})

describe('C2 insecure URLs', () => {
  const insecure = 'http://' + 'example.org/api'
  it('flags a literal insecure host in source', () => {
    expect(rulesOf([file('apps/api/src/a.ts', `const u = '${insecure}'`)])).toEqual(['C2:apps/api/src/a.ts:1'])
    expect(rulesOf([file('.github/workflows/ci.yml', `url: ${insecure}`)])).toEqual(['C2:.github/workflows/ci.yml:1'])
  })
  it('allows localhost, 127.0.0.1 and the W3C XML namespace', () => {
    const text = ['http://' + 'localhost:3001', 'http://' + '127.0.0.1:5173', 'http://' + 'www.w3.org/2000/svg'].join('\n')
    expect(rulesOf([file('apps/web/src/a.ts', text)])).toEqual([])
  })
  it('does not flag a template that has no literal host', () => {
    expect(rulesOf([file('packages/x/src/a.ts', 'log(`listening on http://' + '${host}:${port}`)')])).toEqual([])
  })
  it('flags an insecure host that shares a line with an allowed one', () => {
    const line = `fetch('${'http://' + 'localhost'}'); fetch('${insecure}')`
    expect(rulesOf([file('apps/api/src/a.ts', line)])).toEqual(['C2:apps/api/src/a.ts:1'])
  })
  it('excludes test files', () => {
    expect(rulesOf([file('apps/api/src/a.test.ts', insecure), file('tests/e2e/a.spec.ts', insecure)])).toEqual(['C2:tests/e2e/a.spec.ts:1'])
  })
})

describe('C3 legacy and forbidden APIs', () => {
  it.each([
    [oldRender, 'apps/web/src/main.tsx'],
    [`import x from '${sdkImport}/server'`, 'packages/p/src/a.ts'],
    [`${toolCall}'n', () => 1)`, 'packages/p/src/a.ts'],
    [`${maxStepsWord}: 5`, 'packages/p/agent/a.ts'],
    [`const u = '${herokuHost}'`, 'apps/api/src/a.ts'],
  ])('flags %s', (text, path) => {
    expect(rulesOf([file(path, text)])).toEqual([`C3:${path}:1`])
  })
  it('ignores the same text outside the scanned folders', () => {
    expect(rulesOf([file('docs/notes.md', oldRender), file('scripts/a.ts', oldRender)])).toEqual([])
  })
})

describe('C4 any and ts-ignore', () => {
  it('flags any use of the any type and a ts-ignore comment, in any ts or tsx file', () => {
    expect(rulesOf([file('scripts/a.ts', `const a${anyType} = 1`)])).toEqual(['C4:scripts/a.ts:1'])
    expect(rulesOf([file('apps/web/src/a.tsx', asAny)])).toEqual(['C4:apps/web/src/a.tsx:1'])
    expect(rulesOf([file('x/y.ts', `${tsIgnore}\nconst a = 1`)])).toEqual(['C4:x/y.ts:1'])
  })
  it('does not flag the word "any" in prose or in a non-ts file', () => {
    expect(rulesOf([file('apps/web/src/a.ts', '// there is any chance')])).toEqual([])
    expect(rulesOf([file('README.md', `x${anyType}`)])).toEqual([])
  })
})

describe('C5 colours outside tokens.css', () => {
  it('flags a hex or rgb colour in a web css file', () => {
    expect(rulesOf([file('apps/web/src/a.module.css', 'a { color: #fff; }')])).toEqual(['C5:apps/web/src/a.module.css:1'])
    expect(rulesOf([file('apps/web/src/a.css', 'a { color: rgba(0, 0, 0, .5); }')])).toEqual(['C5:apps/web/src/a.css:1'])
  })
  it('allows tokens.css', () => {
    expect(rulesOf([file('apps/web/src/styles/tokens.css', ':root { --c: #112233; }')])).toEqual([])
  })
  it('does not mistake an id selector or a url fragment for a colour', () => {
    expect(rulesOf([file('apps/web/src/a.css', '#root { margin: 0; }')])).toEqual([])
  })
})

describe('C6 console.log and stdout writes', () => {
  it('flags them in source and allows them in tests', () => {
    expect(rulesOf([file('packages/p/src/a.ts', 'console.log(1)')])).toEqual(['C6:packages/p/src/a.ts:1'])
    expect(rulesOf([file('apps/api/src/a.ts', 'process.stdout.write("x")')])).toEqual(['C6:apps/api/src/a.ts:1'])
    expect(rulesOf([file('packages/p/src/a.test.ts', 'console.log(1)')])).toEqual([])
  })
  it('allows console.error', () => {
    expect(rulesOf([file('packages/p/src/a.ts', 'console.error(1)')])).toEqual([])
  })
})

describe('C7 secrets', () => {
  it('flags env files that are not .env.example, service-account json and pem files', () => {
    const names = ['.env', 'apps/api/.env.local', 'keys/my-service-account-1.json', 'certs/a.pem', 'Keys/Service-Account.JSON']
    const found = checkFiles(names.map((path) => file(path, 'x'))).map((violation) => violation.file)
    expect(found).toEqual(names)
    expect(rulesOf([file('.env.example', 'PORT='), file('apps/api/.env.example', 'PORT=')])).toEqual([])
  })

  it.each([
    ['AWS key', awsKey],
    ['PEM header', pemHeader],
    ['cloudinary URL', cloudinaryUrl],
    ['Google key', googleKey],
    ['live key', liveKey],
  ])('flags a %s anywhere in the repository and never prints it whole', (_name, secret) => {
    const violations = checkFiles([file('docs/notes.md', `text ${secret} text`)])
    expect(violations).toHaveLength(1)
    expect(violations[0]?.rule).toBe('C7')
    const printed = formatViolation(violations[0] as NonNullable<(typeof violations)[number]>)
    expect(printed).not.toContain(secret)
    expect(printed).toContain('docs/notes.md:1')
    expect(printed).toContain('***')
  })

  it('skips binary content', () => {
    expect(rulesOf([file('assets/a.png', `\u0000${awsKey}`)])).toEqual([])
  })
})

describe('C8 index keys', () => {
  it('flags key={index} style props in web tsx files', () => {
    for (const name of ['i', 'idx', 'index']) {
      expect(rulesOf([file('apps/web/src/L.tsx', `<li key={${name}}>x</li>`)])).toEqual(['C8:apps/web/src/L.tsx:1'])
    }
  })
  it('allows a stable id key', () => {
    expect(rulesOf([file('apps/web/src/L.tsx', '<li key={item.id}>x</li>')])).toEqual([])
  })
})

describe('checkFiles', () => {
  it('reports each rule once per line and keeps CRLF line numbers right', () => {
    const text = `a\r\nb\r\nconsole.log(1); console.log(2)\r\n`
    expect(rulesOf([file('packages/p/src/a.ts', text)])).toEqual(['C6:packages/p/src/a.ts:3'])
  })
  it('returns nothing for a clean tree', () => {
    expect(checkFiles([file('apps/web/src/a.tsx', 'export const a = 1')])).toEqual([])
  })
})

describe('checkAgentsCommands', () => {
  const scripts = { typecheck: 'tsc', lint: 'eslint .', test: 'vitest run', 'test:e2e': 'playwright test' }

  it('accepts npm run commands that exist, and npm test', () => {
    const text = 'Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:e2e`.'
    expect(checkAgentsCommands(text, scripts)).toEqual([])
  })

  it('flags an npm run command that is not in package.json, with its line', () => {
    const violations = checkAgentsCommands('intro\nRun `npm run build:all` now\n', scripts)
    expect(violations).toEqual([{ file: 'AGENTS.md', line: 2, rule: 'C10', match: 'npm run build:all' }])
  })

  it('does not treat a workspace flag as part of the script name', () => {
    expect(checkAgentsCommands('`npm run typecheck -w apps/web`', scripts)).toEqual([])
  })
})

describe('checkLockfile', () => {
  // Built at run time so this file never holds the lockfile key it looks for.
  const v1Key = ['node_modules', '@modelcontextprotocol', 'sdk'].join('/')

  function lockfile(packages: Record<string, unknown>): string {
    return JSON.stringify({ name: 'demo', lockfileVersion: 3, packages }, null, 2)
  }

  it('accepts a lockfile with only the MCP v2 packages', () => {
    const text = lockfile({ 'node_modules/@modelcontextprotocol/server': { version: '2.5.0' } })
    expect(checkLockfile(text)).toEqual([])
  })

  it('flags the MCP v1 SDK as an installed package, with its line', () => {
    const text = lockfile({ 'node_modules/zod': { version: '4.6.7' }, [v1Key]: { version: '1.25.2' } })
    const line = text.split('\n').findIndex((row) => row.includes(`"${v1Key}"`)) + 1
    expect(checkLockfile(text)).toEqual([{ file: 'package-lock.json', line, rule: 'C9', match: `"${v1Key}"` }])
  })

  it('flags the SDK nested under another package too', () => {
    const text = lockfile({ [`node_modules/@google/genai/${v1Key}`]: { version: '1.25.2' } })
    expect(checkLockfile(text).map((violation) => violation.rule)).toEqual(['C9'])
  })

  it('does not flag an optional peer declaration that names the SDK', () => {
    const text = lockfile({
      'node_modules/@google/genai': {
        version: '3.12.0',
        peerDependencies: { '@modelcontextprotocol/sdk': '^1.25.2' },
        peerDependenciesMeta: { '@modelcontextprotocol/sdk': { optional: true } },
      },
    })
    expect(checkLockfile(text)).toEqual([])
  })
})

describe('formatViolation', () => {
  it('prints file, line, rule and the matched text', () => {
    expect(formatViolation({ file: 'a.ts', line: 3, rule: 'C6', match: 'console.log' })).toBe('a.ts:3 C6 console.log')
  })
})

describe('checkRepository', () => {
  const roots: string[] = []

  /** A throwaway git repository. Planted values exist only here, never in this tree. */
  function repository(files: Record<string, string>): string {
    const root = mkdtempSync(join(tmpdir(), 'check-text-'))
    roots.push(root)
    execFileSync('git', ['init', '--quiet'], { cwd: root })
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), content)
    }
    return root
  }

  afterEach(() => {
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true })
    }
  })

  const found = (root: string) => checkRepository(root).map((violation) => `${violation.rule}:${violation.file}`)

  it('scans tracked and untracked files but not ignored ones', () => {
    const root = repository({
      '.gitignore': '.env\n',
      '.env': awsKey,
      'docs/tracked.md': awsKey,
      'docs/untracked.md': awsKey,
    })
    execFileSync('git', ['add', 'docs/tracked.md'], { cwd: root })
    expect(found(root).sort()).toEqual(['C7:docs/tracked.md', 'C7:docs/untracked.md'])
  })

  it('still reports the name of a tracked env file that was deleted from disk', () => {
    const root = repository({ '.env': 'PORT=1' })
    execFileSync('git', ['add', '.env'], { cwd: root })
    rmSync(join(root, '.env'))
    expect(found(root)).toEqual(['C7:.env'])
  })

  it('checks the npm run commands of AGENTS.md against the root package.json', () => {
    const root = repository({
      'package.json': JSON.stringify({ scripts: { lint: 'eslint .' } }),
      'AGENTS.md': 'Run `npm run lint` and `npm run missing`.\n',
    })
    expect(found(root)).toEqual(['C10:AGENTS.md'])
  })

  it('checks the root package-lock.json for the MCP v1 SDK', () => {
    const v1Key = ['node_modules', '@modelcontextprotocol', 'sdk'].join('/')
    const root = repository({ 'package-lock.json': JSON.stringify({ packages: { [v1Key]: { version: '1.0.0' } } }) })
    expect(found(root)).toEqual(['C9:package-lock.json'])
  })

  it('passes on this repository lockfile', () => {
    expect(checkLockfile(readFileSync(join(process.cwd(), 'package-lock.json'), 'utf8'))).toEqual([])
  })

  it('fails loudly outside a git repository instead of passing', () => {
    const root = mkdtempSync(join(tmpdir(), 'check-text-'))
    roots.push(root)
    writeFileSync(join(root, '.git'), 'gitdir: does-not-exist')
    expect(() => checkRepository(root)).toThrow()
  })
})
