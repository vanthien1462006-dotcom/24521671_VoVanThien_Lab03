import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MockLanguageModelV4 } from 'ai/test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyPatchTool } from './applyEdits.ts'
import { createQaAgent } from './qaAgent.ts'
import { runQaAgent } from './runQaAgent.ts'
import type { ApprovalDetails } from './runQaAgent.ts'

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
}

const patchCall = (id: string, input: Record<string, string>) => ({
  content: [{ type: 'tool-call' as const, toolCallId: id, toolName: 'applyPatch', input: JSON.stringify(input) }],
  finishReason: { unified: 'tool-calls' as const, raw: undefined },
  usage,
  warnings: [],
})

const textResult = (text: string) => ({
  content: [{ type: 'text' as const, text }],
  finishReason: { unified: 'stop' as const, raw: undefined },
  usage,
  warnings: [],
})

let root: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'run-qa-agent-'))
  await writeFile(join(root, 'page.html'), '<button>Save</button>\n')
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

const proposed = { path: 'page.html', find: '<button>', replace: '<button type="button">' }
const original = '<button>Save</button>\n'
const patched = '<button type="button">Save</button>\n'

function makeAgent(results: ReturnType<typeof patchCall>[] | Array<ReturnType<typeof textResult>>) {
  const model = new MockLanguageModelV4({ doGenerate: results as never })
  return { model, agent: createQaAgent({ model, tools: { applyPatch: applyPatchTool({ rootDir: root }) } }) }
}

describe('runQaAgent', () => {
  it('runs the patch once after the human approves, then returns the final answer', async () => {
    const { model, agent } = makeAgent([patchCall('c1', proposed), textResult('Added type="button".')] as never)
    const askUser = vi.fn<(details: ApprovalDetails) => Promise<boolean>>(async () => true)

    const outcome = await runQaAgent({ agent, prompt: 'fix the button', askUser })

    expect(askUser).toHaveBeenCalledTimes(1)
    expect(askUser.mock.calls[0]?.[0]).toMatchObject({ toolName: 'applyPatch', input: proposed })
    expect(await readFile(join(root, 'page.html'), 'utf8')).toBe(patched)
    expect(model.doGenerateCalls).toHaveLength(2)
    expect(outcome.text).toBe('Added type="button".')
    expect(outcome.decisions).toEqual([expect.objectContaining({ toolName: 'applyPatch', approved: true })])
  })

  it('leaves the files untouched when the human denies', async () => {
    const { agent } = makeAgent([patchCall('c1', proposed), textResult('Understood, no change made.')] as never)
    const outcome = await runQaAgent({ agent, prompt: 'fix the button', askUser: async () => false })

    expect(await readFile(join(root, 'page.html'), 'utf8')).toBe(original)
    expect(outcome.decisions).toEqual([expect.objectContaining({ approved: false })])
    expect(outcome.text).toBe('Understood, no change made.')
  })

  it('counts an askUser failure as a denial and never applies the patch', async () => {
    const { agent } = makeAgent([patchCall('c1', proposed), textResult('stopped')] as never)
    const outcome = await runQaAgent({
      agent,
      prompt: 'fix the button',
      askUser: async () => {
        throw new Error('terminal closed')
      },
    })
    expect(await readFile(join(root, 'page.html'), 'utf8')).toBe(original)
    expect(outcome.decisions).toEqual([expect.objectContaining({ approved: false })])
  })

  it('treats any answer that is not exactly true as a denial', async () => {
    const { agent } = makeAgent([patchCall('c1', proposed), textResult('stopped')] as never)
    const askUser = (async () => 'yes') as unknown as (details: ApprovalDetails) => Promise<boolean>
    const outcome = await runQaAgent({ agent, prompt: 'fix', askUser })
    expect(await readFile(join(root, 'page.html'), 'utf8')).toBe(original)
    expect(outcome.decisions[0]?.approved).toBe(false)
  })

  it('does not ask anyone when the model never calls the patch tool', async () => {
    const { agent } = makeAgent([textResult('Nothing to fix.')] as never)
    const askUser = vi.fn(async () => true)
    const outcome = await runQaAgent({ agent, prompt: 'check', askUser })
    expect(askUser).not.toHaveBeenCalled()
    expect(outcome.text).toBe('Nothing to fix.')
    expect(outcome.decisions).toEqual([])
  })

  it('bounds the number of approval rounds, and nothing runs after the bound', async () => {
    // A model that proposes a patch every time, so approval requests never stop.
    const model = new MockLanguageModelV4({
      doGenerate: (async () => patchCall(`c${Math.random()}`, proposed)) as never,
    })
    const agent = createQaAgent({ model, tools: { applyPatch: applyPatchTool({ rootDir: root }) } })
    const askUser = vi.fn(async () => false)

    const outcome = await runQaAgent({ agent, prompt: 'loop', askUser, maxApprovalRounds: 3 })

    expect(askUser).toHaveBeenCalledTimes(3)
    expect(outcome.stoppedBy).toBe('approval-limit')
    expect(await readFile(join(root, 'page.html'), 'utf8')).toBe(original)
  })
})
