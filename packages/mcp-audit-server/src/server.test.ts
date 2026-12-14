import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createAuditServer } from './server.ts'

// The planted "secret" is assembled at run time so no secret-looking literal sits in this file.
const plantedAwsKey = ['AKIA', 'QRSTUVWX', 'YZ234567'].join('')

let root: string
let client: Client
let handler: ReturnType<typeof createMcpHandler>

async function connect(rootDir: string, readFileImpl?: (path: string) => Promise<Buffer>): Promise<Client> {
  handler = createMcpHandler(() => createAuditServer({ rootDir, ...(readFileImpl ? { readFileImpl } : {}) }))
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

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'audit-server-test-'))
  client = await connect(root)
})

afterEach(async () => {
  await client.close()
  await handler.close()
  await rm(root, { recursive: true, force: true })
})

describe('tools/list', () => {
  it('advertises check_env_leaks with its schemas and a read-only hint', async () => {
    const { tools } = await client.listTools()
    const tool = tools.find((candidate) => candidate.name === 'check_env_leaks')
    expect(tool).toBeDefined()
    expect(tool?.annotations?.readOnlyHint).toBe(true)
    expect(tool?.inputSchema.properties).toHaveProperty('dir')
    expect(tool?.outputSchema?.properties).toHaveProperty('findings')
    expect(tool?.outputSchema?.properties).toHaveProperty('filesScanned')
    expect(tool?.outputSchema?.properties).toHaveProperty('clean')
  })
})

describe('check_env_leaks', () => {
  it('returns clean structured output for a clean directory', async () => {
    await writeFile(join(root, 'a.ts'), 'export const a = 1\n')
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toEqual({ clean: true, filesScanned: 1, findings: [] })
  })

  it('flags a planted leak with isError true and structured findings, without the full secret', async () => {
    await mkdir(join(root, 'src'))
    await writeFile(join(root, 'src', 'config.ts'), `const id = '${plantedAwsKey}'\n`)
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })

    expect(result.isError).toBe(true)
    expect(result.structuredContent).toMatchObject({ clean: false, filesScanned: 1 })
    const findings = (result.structuredContent as { findings: Array<Record<string, unknown>> }).findings
    expect(findings).toHaveLength(1)
    expect(findings[0]).toMatchObject({ rule: 'aws-access-key', line: 1, maskedValue: 'AKIA***' })
    expect(String(findings[0]?.file).replaceAll('\\', '/')).toBe('src/config.ts')
    expect(JSON.stringify(result)).not.toContain(plantedAwsKey)
  })

  it('reports an env file that .gitignore does not cover, and not one that it covers', async () => {
    await writeFile(join(root, '.env'), 'PORT=3000\n')
    const unignored = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    expect(unignored.isError).toBe(true)
    const findings = (unignored.structuredContent as { findings: Array<{ rule: string }> }).findings
    expect(findings.map((finding) => finding.rule)).toContain('unignored-env-file')

    await writeFile(join(root, '.gitignore'), '.env\n')
    const ignored = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    const after = (ignored.structuredContent as { findings: Array<{ rule: string }> }).findings
    expect(after.map((finding) => finding.rule)).not.toContain('unignored-env-file')
  })

  it('skips node_modules and .git', async () => {
    await mkdir(join(root, 'node_modules', 'pkg'), { recursive: true })
    await writeFile(join(root, 'node_modules', 'pkg', 'index.js'), `x = '${plantedAwsKey}'\n`)
    await mkdir(join(root, '.git'))
    await writeFile(join(root, '.git', 'config'), `x = '${plantedAwsKey}'\n`)
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toMatchObject({ clean: true, filesScanned: 0 })
  })

  it('refuses a path outside the root with an isError text result', async () => {
    for (const dir of ['..', '../..', process.platform === 'win32' ? 'C:\\Windows' : '/etc']) {
      const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir } })
      expect(result.isError, dir).toBe(true)
      expect(textOf(result)).toMatch(/outside the allowed root/)
      expect(textOf(result)).not.toContain(root)
    }
  })

  it('rejects arguments that do not match the input schema', async () => {
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: 42 } })
    expect(result.isError).toBe(true)
  })
})

describe('recoverable error frames', () => {
  it('answers a missing directory with isError and a text block, and the connection keeps working', async () => {
    await writeFile(join(root, 'a.ts'), 'export const a = 1\n')

    const missing = await client.callTool({ name: 'check_env_leaks', arguments: { dir: 'does-not-exist' } })
    expect(missing.isError).toBe(true)
    expect(missing.content).toEqual([{ type: 'text', text: 'The directory was not found' }])
    expect(missing.structuredContent).toBeUndefined()

    const next = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    expect(next.isError).toBeFalsy()
    expect(next.structuredContent).toMatchObject({ clean: true, filesScanned: 1 })
  })

  it('answers a path that is a file, not a directory, with isError', async () => {
    await writeFile(join(root, 'a.ts'), 'x\n')
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: 'a.ts' } })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toBe('The path is not a directory')
  })

  it('answers an unreadable file with isError naming the file, and the next call still succeeds', async () => {
    await writeFile(join(root, 'locked.ts'), 'secret stuff\n')
    await client.close()
    await handler.close()
    const failing = (path: string): Promise<Buffer> =>
      path.endsWith('locked.ts') ? Promise.reject(Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' })) : readFile(path)
    handler = createMcpHandler(() => createAuditServer({ rootDir: root, readFileImpl: failing }))
    client = new Client({ name: 'test-harness', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } })
    await client.connect(
      new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
        fetch: (url, init) => handler.fetch(new Request(url, init)),
      }),
    )

    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    expect(result.isError).toBe(true)
    expect(result.content).toEqual([{ type: 'text', text: 'A file could not be read: locked.ts' }])

    await rm(join(root, 'locked.ts'))
    const next = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    expect(next.isError).toBeFalsy()
  })

  it('never puts a stack trace, an absolute path or an error code in any error result', async () => {
    const outcomes = [
      await client.callTool({ name: 'check_env_leaks', arguments: { dir: 'nope' } }),
      await client.callTool({ name: 'check_env_leaks', arguments: { dir: '..' } }),
      await client.callTool({ name: 'check_env_leaks', arguments: { dir: 7 } }),
    ]
    for (const outcome of outcomes) {
      const text = textOf(outcome)
      expect(outcome.isError).toBe(true)
      expect(text).not.toMatch(/\bat\s+\S+\s+\(|\.ts:\d+|node:internal|ENOENT|EACCES/)
      expect(text).not.toContain(root)
    }
  })
})

/** Replaces the client with one whose server reads files through `readFileImpl`. */
async function reconnect(readFileImpl: (path: string) => Promise<Buffer>): Promise<void> {
  await client.close()
  await handler.close()
  client = await connect(root, readFileImpl)
}

const audit = (dir: unknown) => client.callTool({ name: 'audit_wcag_buttons', arguments: { dir } })

// The defects exist only in the temporary directory.
const unlabelledButton = 'export const Bad = () => (\n  <button type="button"><svg /></button>\n)\n'
const labelledButton = 'export const Good = () => <button type="button">Save</button>\n'

describe('audit_wcag_buttons', () => {
  it('is advertised with its schemas and a read-only hint', async () => {
    const { tools } = await client.listTools()
    const tool = tools.find((candidate) => candidate.name === 'audit_wcag_buttons')
    expect(tool).toBeDefined()
    expect(tool?.annotations?.readOnlyHint).toBe(true)
    expect(tool?.inputSchema.properties).toHaveProperty('dir')
    expect(tool?.outputSchema?.properties).toHaveProperty('violationCount')
    expect(tool?.outputSchema?.properties).toHaveProperty('violations')
  })

  it('returns zero violations and no isError for a clean directory', async () => {
    await writeFile(join(root, 'Good.tsx'), labelledButton)
    const result = await audit('.')
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toEqual({ violationCount: 0, violations: [] })
    expect(textOf(result)).toBe('No button accessibility violations found in 1 files.')
  })

  it('reports a planted unlabelled button with isError true and structured detail', async () => {
    await mkdir(join(root, 'src'))
    await writeFile(join(root, 'src', 'Bad.tsx'), unlabelledButton)
    await writeFile(join(root, 'src', 'Good.tsx'), labelledButton)

    const result = await audit('.')

    expect(result.isError).toBe(true)
    expect(result.structuredContent).toMatchObject({
      violationCount: 1,
      violations: [{ file: 'src/Bad.tsx', line: 2, rule: 'button-without-name' }],
    })
    expect(textOf(result)).toContain('src/Bad.tsx:2 button-without-name')
  })

  it('reads only files that can hold JSX and skips dependencies', async () => {
    await mkdir(join(root, 'node_modules', 'pkg'), { recursive: true })
    await writeFile(join(root, 'node_modules', 'pkg', 'index.jsx'), unlabelledButton)
    for (const name of ['a.ts', 'b.tsx', 'c.js', 'notes.md']) {
      await writeFile(join(root, name), 'export {}\n')
    }
    const opened: string[] = []
    await reconnect((path) => {
      opened.push(basename(path))
      return readFile(path)
    })

    const result = await audit('.')

    expect(result.structuredContent).toEqual({ violationCount: 0, violations: [] })
    expect(opened.sort()).toEqual(['b.tsx', 'c.js'])
  })

  it('refuses a path outside the root with an isError text result', async () => {
    for (const dir of ['..', process.platform === 'win32' ? 'C:\\Windows' : '/etc']) {
      const result = await audit(dir)
      expect(result.isError, dir).toBe(true)
      expect(textOf(result)).toMatch(/outside the allowed root/)
      expect(textOf(result)).not.toContain(root)
      expect(result.structuredContent).toBeUndefined()
    }
  })

  it('answers a missing directory and a bad argument with isError', async () => {
    const missing = await audit('does-not-exist')
    expect(missing.isError).toBe(true)
    expect(missing.content).toEqual([{ type: 'text', text: 'The directory was not found' }])
    expect((await audit(42)).isError).toBe(true)
  })

  it('answers an unreadable file with isError naming the file', async () => {
    await writeFile(join(root, 'Locked.tsx'), labelledButton)
    await reconnect(() => Promise.reject(Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' })))
    const result = await audit('.')
    expect(result.isError).toBe(true)
    expect(result.content).toEqual([{ type: 'text', text: 'A file could not be read: Locked.tsx' }])
  })
})
