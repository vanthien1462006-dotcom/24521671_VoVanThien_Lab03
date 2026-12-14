import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const serverEntry = fileURLToPath(new URL('./stdio.ts', import.meta.url))

// The fake key is assembled at run time and written only into the temporary project.
const plantedKey = ['AKIA', 'E2ETESTK', 'EY234567'].join('')

const toolbar = (button: string) => `export const Toolbar = () => (\n  <nav>\n    ${button}\n  </nav>\n)\n`

let project: string
let client: Client
let serverLog: string

async function writeProject(config: string, button: string): Promise<void> {
  await mkdir(join(project, 'src'), { recursive: true })
  await writeFile(join(project, 'src', 'config.ts'), config)
  await writeFile(join(project, 'src', 'Toolbar.tsx'), toolbar(button))
}

const call = (name: string) => client.callTool({ name, arguments: { dir: '.' } })

beforeEach(async () => {
  project = await mkdtemp(join(tmpdir(), 'audit-e2e-'))
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry],
    env: { AUDIT_ROOT_DIR: project },
    stderr: 'pipe',
  })
  serverLog = ''
  transport.stderr?.on('data', (chunk: Buffer) => {
    serverLog += chunk.toString('utf8')
  })
  client = new Client({ name: 'e2e', version: '1.0.0' })
  await client.connect(transport)
}, 30000)

afterEach(async () => {
  await client.close()
  await rm(project, { recursive: true, force: true })
})

describe('planted defects over a real stdio connection', () => {
  it('reports the fake secret and the unlabelled button without revealing the secret', async () => {
    await writeProject(`export const accessId = '${plantedKey}'\n`, '<button type="button"><svg /></button>')

    const leaks = await call('check_env_leaks')
    const buttons = await call('audit_wcag_buttons')

    expect(leaks.isError).toBe(true)
    expect(leaks.structuredContent).toMatchObject({
      clean: false,
      findings: [{ file: 'src/config.ts', line: 1, rule: 'aws-access-key', maskedValue: 'AKIA***' }],
    })
    expect(buttons.isError).toBe(true)
    expect(buttons.structuredContent).toMatchObject({
      violationCount: 1,
      violations: [{ file: 'src/Toolbar.tsx', line: 3, rule: 'button-without-name' }],
    })
    expect(JSON.stringify([leaks, buttons])).not.toContain(plantedKey)
    expect(serverLog).not.toContain(plantedKey)
  }, 30000)

  it('reports nothing once both defects are fixed', async () => {
    await writeProject('export const accessId = process.env.ACCESS_ID\n', '<button type="button">Menu</button>')

    const leaks = await call('check_env_leaks')
    const buttons = await call('audit_wcag_buttons')

    expect(leaks.isError).toBeFalsy()
    expect(leaks.structuredContent).toMatchObject({ clean: true, filesScanned: 2 })
    expect(buttons.isError).toBeFalsy()
    expect(buttons.structuredContent).toEqual({ violationCount: 0, violations: [] })
  }, 30000)
})
