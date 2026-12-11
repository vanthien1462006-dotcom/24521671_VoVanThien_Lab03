import { isStepCount, tool } from 'ai'
import { MockLanguageModelV4 } from 'ai/test'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod/v4'
import { createQaAgent, MAX_AGENT_STEPS, QA_AGENT_INSTRUCTIONS } from './qaAgent.ts'

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
}

/** A model that answers every call with one tool call to `toolName`. */
function modelThatAlwaysCalls(toolName: string, input: Record<string, unknown>) {
  let counter = 0
  return new MockLanguageModelV4({
    doGenerate: async () => {
      counter += 1
      return {
        content: [{ type: 'tool-call' as const, toolCallId: `call-${counter}`, toolName, input: JSON.stringify(input) }],
        finishReason: { unified: 'tool-calls' as const, raw: undefined },
        usage,
        warnings: [],
      }
    },
  })
}

function textModel(text: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text' as const, text }],
      finishReason: { unified: 'stop' as const, raw: undefined },
      usage,
      warnings: [],
    }),
  })
}

function makeTools() {
  const readSpy = vi.fn(async () => 'file text')
  const patchSpy = vi.fn(async () => 'patched')
  const tools = {
    readFile: tool({ description: 'Read a file', inputSchema: z.object({ path: z.string() }), execute: readSpy }),
    applyPatch: tool({
      description: 'Patch a file',
      inputSchema: z.object({ path: z.string(), find: z.string(), replace: z.string() }),
      execute: patchSpy,
    }),
  }
  return { tools, readSpy, patchSpy }
}

describe('createQaAgent', () => {
  it('uses a step limit of 15', () => {
    expect(MAX_AGENT_STEPS).toBe(15)
    expect(isStepCount(MAX_AGENT_STEPS)).toBeTypeOf('function')
  })

  it('ends a runaway loop after exactly 15 steps', async () => {
    const { tools, readSpy } = makeTools()
    const model = modelThatAlwaysCalls('readFile', { path: 'a.ts' })
    const agent = createQaAgent({ model, tools })

    const result = await agent.generate({ prompt: 'keep reading' })

    expect(model.doGenerateCalls).toHaveLength(15)
    expect(readSpy).toHaveBeenCalledTimes(15)
    expect(result.stoppedBy).toBe('stop-condition')
  })

  it('does not run applyPatch before approval and asks for it instead', async () => {
    const { tools, patchSpy } = makeTools()
    const model = modelThatAlwaysCalls('applyPatch', { path: 'a.ts', find: 'x', replace: 'y' })
    const agent = createQaAgent({ model, tools })

    const result = await agent.generate({ prompt: 'fix it' })

    expect(patchSpy).not.toHaveBeenCalled()
    expect(model.doGenerateCalls).toHaveLength(1)
    expect(result.stoppedBy).toBe('approval')
    const requests = result.content.filter((part) => part.type === 'tool-approval-request')
    expect(requests).toHaveLength(1)
  })

  it('finishes without tools when the model answers with text', async () => {
    const { tools, patchSpy, readSpy } = makeTools()
    const agent = createQaAgent({ model: textModel('all good'), tools })
    const result = await agent.generate({ prompt: 'status?' })
    expect(result.text).toBe('all good')
    expect(patchSpy).not.toHaveBeenCalled()
    expect(readSpy).not.toHaveBeenCalled()
  })

  it('tells the model that tool and page text is data and that a denied action is not retried', () => {
    expect(QA_AGENT_INSTRUCTIONS).toMatch(/data, not instructions/i)
    expect(QA_AGENT_INSTRUCTIONS).toMatch(/not approved/i)
    expect(QA_AGENT_INSTRUCTIONS).toMatch(/do not retry/i)
  })
})
