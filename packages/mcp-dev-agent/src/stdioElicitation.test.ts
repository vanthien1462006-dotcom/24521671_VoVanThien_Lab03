import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMCPClient, ElicitationRequestSchema } from '@ai-sdk/mcp'
import type { ElicitResult } from '@ai-sdk/mcp'
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// The dev agent reaches its tools through @ai-sdk/mcp over stdio. On the 2026-07-28 protocol that
// client declares its capabilities in each request's envelope, not through initialize.
const STDIO_ENTRY = fileURLToPath(new URL('./stdio.ts', import.meta.url))
const ORIGINAL = 'export const Like = () => <button>♥</button>\n'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'dev-agent-stdio-elicit-'))
  await mkdir(join(root, 'src'))
  await writeFile(join(root, 'src', 'Like.tsx'), ORIGINAL)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

async function proposeOverStdio(answer: ElicitResult): Promise<{ output: unknown; messages: string[] }> {
  const client = await createMCPClient({
    transport: new StdioMCPTransport({
      command: process.execPath,
      args: [STDIO_ENTRY],
      env: { DEV_AGENT_ROOT_DIR: root, PATH: process.env.PATH ?? '' },
    }),
    capabilities: { elicitation: {} },
  })
  const messages: string[] = []
  client.onElicitationRequest(ElicitationRequestSchema, async (request) => {
    messages.push(request.params.message)
    return answer
  })
  try {
    const tool = (await client.tools()).propose_a11y_patch
    const output = await tool?.execute?.(
      { path: 'src/Like.tsx', find: '<button>', replace: '<button type="button">', reason: 'Add a type' },
      { toolCallId: 'call-1', messages: [], context: {} },
    )
    return { output, messages }
  } finally {
    await client.close()
  }
}

describe('propose_a11y_patch through the @ai-sdk/mcp stdio client', () => {
  it('asks the human with the diff and writes on accept', async () => {
    const { output, messages } = await proposeOverStdio({ action: 'accept', content: { approve: true } })
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('+export const Like = () => <button type="button">♥</button>')
    expect(output).toMatchObject({ structuredContent: { applied: true, path: 'src/Like.tsx' } })
    expect(await readFile(join(root, 'src', 'Like.tsx'), 'utf8')).toBe(ORIGINAL.replace('<button>', '<button type="button">'))
  }, 30000)

  it('writes nothing on decline', async () => {
    const { output, messages } = await proposeOverStdio({ action: 'decline' })
    expect(messages).toHaveLength(1)
    expect(output).toMatchObject({ structuredContent: { applied: false } })
    expect(await readFile(join(root, 'src', 'Like.tsx'), 'utf8')).toBe(ORIGINAL)
  }, 30000)
})
