import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDevAgentServer } from './server.ts'
import type { AuditBrowser, DevAgentServerOptions, LaunchBrowser } from './server.ts'

// Planted values are assembled at run time so that no secret-looking literal is committed.
const planted = ['Qw3', 'Er5', 'Ty7', 'Ui9', 'Op2', 'As4'].join('')

const CLEAN_SNAPSHOT = '- main:\n  - heading "Clean" [level=1]\n  - button "Save"'
const BROKEN_SNAPSHOT = '- main:\n  - heading "Title" [level=1]\n  - heading "Deep" [level=3]\n  - button'

let root: string
let client: Client
let handler: ReturnType<typeof createMcpHandler>

async function connect(options: Partial<DevAgentServerOptions> = {}): Promise<Client> {
  handler = createMcpHandler(() => createDevAgentServer({ rootDir: root, allowedOrigins: '', ...options }))
  const transport = new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  })
  const instance = new Client({ name: 'test-harness', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } })
  await instance.connect(transport)
  return instance
}

function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
  const content = result.content as Array<{ type: string; text?: string }>
  return content.map((block) => block.text ?? '').join('\n')
}

interface FakeBrowserOptions {
  snapshot?: string
  gotoError?: Error
  finalUrl?: string
}

function fakeBrowser({ snapshot = CLEAN_SNAPSHOT, gotoError, finalUrl }: FakeBrowserOptions = {}) {
  const close = vi.fn(async () => {})
  const goto = vi.fn(async (url: string) => {
    if (gotoError) throw gotoError
    current = finalUrl ?? url
    return null
  })
  const ariaSnapshot = vi.fn(async () => snapshot)
  let current = 'about:blank'
  const browser: AuditBrowser = {
    newPage: async () => ({ goto, url: () => current, locator: () => ({ ariaSnapshot }) }),
    close,
  }
  const launchBrowser: LaunchBrowser = vi.fn(async () => browser)
  return { launchBrowser, close, goto, ariaSnapshot }
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'dev-agent-server-test-'))
})

afterEach(async () => {
  await client.close()
  await handler.close()
  await rm(root, { recursive: true, force: true })
})

describe('tools/list', () => {
  it('advertises the two read-only tools with the 11.2 schemas', async () => {
    client = await connect()
    const { tools } = await client.listTools()
    const scan = tools.find((tool) => tool.name === 'scan_env_secrets')
    const audit = tools.find((tool) => tool.name === 'audit_wcag_route')
    expect(scan?.annotations?.readOnlyHint).toBe(true)
    expect(audit?.annotations?.readOnlyHint).toBe(true)
    expect(Object.keys(scan?.inputSchema.properties ?? {}).sort()).toEqual(['dir', 'includeEnvFiles'])
    expect(Object.keys(scan?.outputSchema?.properties ?? {}).sort()).toEqual(['findingCount', 'findings', 'unignoredEnvFiles'])
    expect(Object.keys(audit?.inputSchema.properties ?? {}).sort()).toEqual(['timeoutMs', 'url'])
    expect(Object.keys(audit?.outputSchema?.properties ?? {}).sort()).toEqual(['url', 'violationCount', 'violations'])
  })
})

describe('scan_env_secrets', () => {
  it('returns a clean result without isError', async () => {
    await writeFile(join(root, 'a.ts'), 'export const a = 1\n')
    client = await connect()
    const result = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.' } })
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toEqual({ findingCount: 0, findings: [], unignoredEnvFiles: [] })
  })

  it('reports findings as isError with masked values only', async () => {
    await mkdir(join(root, 'src'))
    await writeFile(join(root, 'src', 'config.ts'), `export const config = { clientSecret: '${planted}' }\n`)
    client = await connect()
    const result = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: 'src' } })
    expect(result.isError).toBe(true)
    expect(result.structuredContent).toMatchObject({
      findingCount: 2,
      findings: [
        { file: 'src/config.ts', line: 1, rule: 'key-assignment', maskedValue: `${planted.slice(0, 4)}***` },
        { file: 'src/config.ts', line: 1, rule: 'ast-secret-literal', maskedValue: `${planted.slice(0, 4)}***` },
      ],
    })
    expect(JSON.stringify(result)).not.toContain(planted)
  })

  it('reads .env files only when includeEnvFiles is true, and reports env files that .gitignore misses', async () => {
    await writeFile(join(root, '.env'), `API_KEY=${planted}\n`)
    client = await connect()
    const skipped = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.' } })
    expect(skipped.structuredContent).toEqual({ findingCount: 0, findings: [], unignoredEnvFiles: ['.env'] })
    expect(skipped.isError).toBe(true)

    await writeFile(join(root, '.gitignore'), '.env\n')
    const included = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.', includeEnvFiles: true } })
    expect(included.structuredContent).toMatchObject({ findingCount: 1, unignoredEnvFiles: [] })
    expect(JSON.stringify(included)).not.toContain(planted)
  })

  it('skips node_modules and refuses a directory outside the root', async () => {
    await mkdir(join(root, 'node_modules'))
    await writeFile(join(root, 'node_modules', 'x.ts'), `const apiKey = '${planted}'\n`)
    client = await connect()
    const result = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.' } })
    expect(result.structuredContent).toMatchObject({ findingCount: 0 })
    const outside = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '..' } })
    expect(outside.isError).toBe(true)
    expect(outside.structuredContent).toBeUndefined()
    expect(textOf(outside)).toMatch(/outside/i)
  })
})

describe('audit_wcag_route', () => {
  it('reports violations as isError and closes the browser', async () => {
    const fake = fakeBrowser({ snapshot: BROKEN_SNAPSHOT })
    client = await connect({ launchBrowser: fake.launchBrowser })
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://127.0.0.1:5173/' } })
    expect(result.isError).toBe(true)
    expect(result.structuredContent).toEqual({
      url: 'http://127.0.0.1:5173/',
      violationCount: 2,
      violations: [
        expect.objectContaining({ rule: 'heading-level-skip', role: 'heading', name: 'Deep' }),
        expect.objectContaining({ rule: 'button-without-name', role: 'button' }),
      ],
    })
    expect(fake.goto).toHaveBeenCalledWith('http://127.0.0.1:5173/', expect.objectContaining({ timeout: 10000 }))
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('returns a clean result, passes timeoutMs on, and closes the browser', async () => {
    const fake = fakeBrowser()
    client = await connect({ launchBrowser: fake.launchBrowser })
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://localhost:4173/feed', timeoutMs: 2000 } })
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toEqual({ url: 'http://localhost:4173/feed', violationCount: 0, violations: [] })
    expect(fake.goto).toHaveBeenCalledWith('http://localhost:4173/feed', expect.objectContaining({ timeout: 2000 }))
    expect(fake.ariaSnapshot).toHaveBeenCalledWith({ timeout: 2000 })
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('refuses a disallowed URL without launching a browser', async () => {
    const fake = fakeBrowser()
    client = await connect({ launchBrowser: fake.launchBrowser })
    for (const url of ['https://example.com/', 'file:///etc/hosts', 'http://10.0.0.1:80/']) {
      const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url } })
      expect(result.isError, url).toBe(true)
      expect(result.structuredContent).toBeUndefined()
    }
    expect(fake.launchBrowser).not.toHaveBeenCalled()
  })

  it('allows an https origin listed in the allowlist', async () => {
    const fake = fakeBrowser()
    client = await connect({ launchBrowser: fake.launchBrowser, allowedOrigins: 'https://app.example.com' })
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'https://app.example.com/' } })
    expect(result.isError).toBeFalsy()
  })

  it('reports a navigation timeout as isError and still closes the browser', async () => {
    const timeout = new Error('page.goto: Timeout 1000ms exceeded.')
    timeout.name = 'TimeoutError'
    const fake = fakeBrowser({ gotoError: timeout })
    client = await connect({ launchBrowser: fake.launchBrowser })
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://127.0.0.1:5173/', timeoutMs: 1000 } })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toMatch(/1000 ms/)
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('refuses to audit a page that redirected to a disallowed origin, and closes the browser', async () => {
    const fake = fakeBrowser({ finalUrl: 'https://elsewhere.example.net/' })
    client = await connect({ launchBrowser: fake.launchBrowser })
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://127.0.0.1:5173/' } })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toMatch(/redirect/i)
    expect(fake.ariaSnapshot).not.toHaveBeenCalled()
    expect(fake.close).toHaveBeenCalledTimes(1)
  })
})

const ORIGINAL = 'export function Like() {\n  return <button>♥</button>\n}\n'
const FIND = '<button>♥</button>'
const REPLACE = '<button type="button" aria-label="Like">♥</button>'

let writes: string[] = []

type Answer = 'accept' | 'decline' | 'cancel' | 'accept-false'

interface Connected {
  client: Client
  messages: string[]
}

async function connectForPatch(answer: Answer | undefined, onAsk?: () => Promise<void>): Promise<Connected> {
  writes = []
  handler = createMcpHandler(() =>
    createDevAgentServer({
      rootDir: root,
      allowedOrigins: '',
      writeFileImpl: async (path, text) => {
        writes.push(path)
        await writeFile(path, text)
      },
    }),
  )
  const transport = new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  })
  const capabilities = answer === undefined ? {} : { capabilities: { elicitation: { form: {} } } }
  const instance = new Client({ name: 'test-harness', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' }, ...capabilities })
  const messages: string[] = []
  if (answer !== undefined) {
    instance.setRequestHandler('elicitation/create', async (request) => {
      messages.push(request.params.message)
      await onAsk?.()
      if (answer === 'accept') return { action: 'accept' as const, content: { approve: true } }
      if (answer === 'accept-false') return { action: 'accept' as const, content: { approve: false } }
      return { action: answer }
    })
  }
  await instance.connect(transport)
  client = instance
  return { client: instance, messages }
}


const args = (path = 'src/Like.tsx', find = FIND) => ({ path, find, replace: REPLACE, reason: 'Give the button a type and a name' })

describe('propose_a11y_patch', () => {
  beforeEach(async () => {
    await mkdir(join(root, 'src'))
    await writeFile(join(root, 'src', 'Like.tsx'), ORIGINAL)
  })

  it('is advertised as not read-only and not destructive, with the 11.2 schemas', async () => {
    await connectForPatch('decline')
    const { tools } = await client.listTools()
    const tool = tools.find((candidate) => candidate.name === 'propose_a11y_patch')
    expect(tool?.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: false })
    expect(Object.keys(tool?.inputSchema.properties ?? {}).sort()).toEqual(['find', 'path', 'reason', 'replace'])
    expect(Object.keys(tool?.outputSchema?.properties ?? {}).sort()).toEqual(['applied', 'diff', 'path'])
    expect(tools.map((candidate) => candidate.name).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets'])
  })

  it('shows the exact diff to the human and writes once on accept', async () => {
    const { messages } = await connectForPatch('accept')
    const result = await client.callTool({ name: 'propose_a11y_patch', arguments: args() })
    expect(result.isError).toBeFalsy()
    const output = result.structuredContent as { applied: boolean; path: string; diff: string }
    expect(output.applied).toBe(true)
    expect(output.path).toBe('src/Like.tsx')
    expect(output.diff).toContain(`+  return ${REPLACE}`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(output.diff)
    expect(messages[0]).toContain('Give the button a type and a name')
    expect(writes).toHaveLength(1)
    expect(await readFile(join(root, 'src', 'Like.tsx'), 'utf8')).toBe(ORIGINAL.replace(FIND, REPLACE))
  })

  for (const answer of ['decline', 'cancel', 'accept-false'] as const) {
    it(`writes nothing when the human answers ${answer}`, async () => {
      await connectForPatch(answer)
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: args() })
      expect(result.isError).toBeFalsy()
      expect(result.structuredContent).toMatchObject({ applied: false, path: 'src/Like.tsx' })
      expect(writes).toEqual([])
      expect(await readFile(join(root, 'src', 'Like.tsx'), 'utf8')).toBe(ORIGINAL)
    })
  }

  it('fails closed with isError when the client cannot elicit', async () => {
    await connectForPatch(undefined)
    const result = await client.callTool({ name: 'propose_a11y_patch', arguments: args() })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toMatch(/cannot ask/i)
    expect(writes).toEqual([])
    expect(await readFile(join(root, 'src', 'Like.tsx'), 'utf8')).toBe(ORIGINAL)
  })

  it('writes nothing when the file changes while the human decides', async () => {
    await connectForPatch('accept', async () => {
      await writeFile(join(root, 'src', 'Like.tsx'), ORIGINAL.replace('Like()', 'Like(props)'))
    })
    const result = await client.callTool({ name: 'propose_a11y_patch', arguments: args() })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toMatch(/changed/i)
    expect(writes).toEqual([])
  })

  it('refuses paths outside the root, .env files, node_modules and .git without asking', async () => {
    const ask = vi.fn(async () => {})
    await connectForPatch('accept', ask)
    await writeFile(join(root, '.env.local'), 'A=<button>♥</button>\n')
    await mkdir(join(root, 'node_modules'))
    await writeFile(join(root, 'node_modules', 'x.tsx'), ORIGINAL)
    for (const path of ['../outside.tsx', '.env.local', '.env.example', 'node_modules/x.tsx', 'src/../node_modules/x.tsx', '.git/config']) {
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: args(path) })
      expect(result.isError, path).toBe(true)
    }
    expect(ask).not.toHaveBeenCalled()
    expect(writes).toEqual([])
  })

  it('reports a find text that does not match exactly once as isError', async () => {
    await connectForPatch('accept')
    for (const find of ['<a>', 'button']) {
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: args('src/Like.tsx', find) })
      expect(result.isError, find).toBe(true)
    }
    const missing = await client.callTool({ name: 'propose_a11y_patch', arguments: args('src/Missing.tsx') })
    expect(missing.isError).toBe(true)
    expect(writes).toEqual([])
  })
})
