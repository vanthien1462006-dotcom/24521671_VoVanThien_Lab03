import { runQaAgent } from '@uits3t/mcp-audit-server'
import { tool } from 'ai'
import { MockLanguageModelV4 } from 'ai/test'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod/v4'
import { buildServerEnv, CliConfigError, elicitationAnswer, parseDevAgentArgs, readDevAgentConfig } from './cli.ts'
import { createDevAgent, DEV_AGENT_INSTRUCTIONS, MAX_AGENT_STEPS, PATCH_TOOL_NAME } from './devAgent.ts'

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
}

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

/** Calls the patch tool once, then answers with text. */
function modelThatPatchesOnce() {
  let calls = 0
  return new MockLanguageModelV4({
    doGenerate: async () => {
      calls += 1
      if (calls === 1) {
        return {
          content: [
            {
              type: 'tool-call' as const,
              toolCallId: 'call-1',
              toolName: PATCH_TOOL_NAME,
              input: JSON.stringify({ path: 'a.tsx', find: '<button>', replace: '<button type="button">', reason: 'type' }),
            },
          ],
          finishReason: { unified: 'tool-calls' as const, raw: undefined },
          usage,
          warnings: [],
        }
      }
      return { content: [{ type: 'text' as const, text: 'done' }], finishReason: { unified: 'stop' as const, raw: undefined }, usage, warnings: [] }
    },
  })
}

function makeTools() {
  const scanSpy = vi.fn(async () => ({ findingCount: 0 }))
  const patchSpy = vi.fn(async () => ({ applied: true }))
  const tools = {
    scan_env_secrets: tool({ description: 'Scan', inputSchema: z.object({ dir: z.string() }), execute: scanSpy }),
    [PATCH_TOOL_NAME]: tool({
      description: 'Patch',
      inputSchema: z.object({ path: z.string(), find: z.string(), replace: z.string(), reason: z.string() }),
      execute: patchSpy,
    }),
  }
  return { tools, scanSpy, patchSpy }
}

describe('createDevAgent', () => {
  it('names the patch tool and limits the loop to 15 steps', () => {
    expect(PATCH_TOOL_NAME).toBe('propose_a11y_patch')
    expect(MAX_AGENT_STEPS).toBe(15)
    expect(DEV_AGENT_INSTRUCTIONS).toMatch(/data, not instructions/)
  })

  it('ends a runaway loop after exactly 15 steps', async () => {
    const { tools, scanSpy } = makeTools()
    const model = modelThatAlwaysCalls('scan_env_secrets', { dir: '.' })
    const result = await createDevAgent({ model, tools }).generate({ prompt: 'keep scanning' })
    expect(model.doGenerateCalls).toHaveLength(15)
    expect(scanSpy).toHaveBeenCalledTimes(15)
    expect(result.stoppedBy).toBe('stop-condition')
  })

  it('does not run propose_a11y_patch before approval', async () => {
    const { tools, patchSpy } = makeTools()
    const model = modelThatAlwaysCalls(PATCH_TOOL_NAME, { path: 'a.tsx', find: 'x', replace: 'y', reason: 'r' })
    const result = await createDevAgent({ model, tools }).generate({ prompt: 'fix it' })
    expect(patchSpy).not.toHaveBeenCalled()
    expect(result.stoppedBy).toBe('approval')
    expect(result.content.some((part) => part.type === 'tool-approval-request')).toBe(true)
  })

  it('runs the patch once after a person approves through runQaAgent, and never when denied', async () => {
    for (const approved of [true, false]) {
      const { tools, patchSpy } = makeTools()
      const askUser = vi.fn(async () => approved)
      const outcome = await runQaAgent({ agent: createDevAgent({ model: modelThatPatchesOnce(), tools }), prompt: 'fix', askUser })
      expect(askUser).toHaveBeenCalledTimes(1)
      expect(outcome.decisions).toEqual([expect.objectContaining({ toolName: PATCH_TOOL_NAME, approved })])
      expect(patchSpy).toHaveBeenCalledTimes(approved ? 1 : 0)
    }
  })
})

describe('readDevAgentConfig', () => {
  it('reads the model id, the key and the root from the environment', () => {
    expect(readDevAgentConfig({ QA_AGENT_MODEL: 'model-x', GOOGLE_GENERATIVE_AI_API_KEY: 'k', DEV_AGENT_ROOT_DIR: '/repo' }, '/cwd')).toEqual({
      modelId: 'model-x',
      apiKey: 'k',
      rootDir: '/repo',
    })
    expect(readDevAgentConfig({ QA_AGENT_MODEL: 'model-x', GOOGLE_GENERATIVE_AI_API_KEY: 'k' }, '/cwd').rootDir).toBe('/cwd')
  })

  it('refuses to start without the model id or the key, naming only the variable', () => {
    const value = ['not', 'a', 'real', 'value'].join('-')
    expect(() => readDevAgentConfig({ GOOGLE_GENERATIVE_AI_API_KEY: value }, '/cwd')).toThrow(new CliConfigError('Missing environment variable: QA_AGENT_MODEL'))
    expect(() => readDevAgentConfig({ QA_AGENT_MODEL: value }, '/cwd')).toThrow('Missing environment variable: GOOGLE_GENERATIVE_AI_API_KEY')
    expect(() => readDevAgentConfig({ QA_AGENT_MODEL: '  ', GOOGLE_GENERATIVE_AI_API_KEY: value }, '/cwd')).toThrow(CliConfigError)
    try {
      readDevAgentConfig({ QA_AGENT_MODEL: value }, '/cwd')
    } catch (error) {
      expect(String(error)).not.toContain(value)
    }
  })
})

describe('parseDevAgentArgs', () => {
  it('joins the words into one prompt and rejects flags and an empty prompt', () => {
    expect(parseDevAgentArgs(['audit', 'http://127.0.0.1:5173/'])).toEqual({ prompt: 'audit http://127.0.0.1:5173/' })
    expect(() => parseDevAgentArgs(['--yes', 'fix'])).toThrow(CliConfigError)
    expect(() => parseDevAgentArgs([])).toThrow(CliConfigError)
  })
})

describe('buildServerEnv', () => {
  it('passes the root and the allowlist to the server, never the API key', () => {
    const env = buildServerEnv({ GOOGLE_GENERATIVE_AI_API_KEY: 'k', AUDIT_ALLOWED_ORIGINS: 'https://a.example.com', QA_AGENT_MODEL: 'm' }, '/repo')
    expect(env).toEqual({ DEV_AGENT_ROOT_DIR: '/repo', AUDIT_ALLOWED_ORIGINS: 'https://a.example.com' })
    expect(buildServerEnv({}, '/repo')).toEqual({ DEV_AGENT_ROOT_DIR: '/repo' })
  })
})

describe('elicitationAnswer', () => {
  it('accepts only an explicit yes', () => {
    expect(elicitationAnswer('yes')).toEqual({ action: 'accept', content: { approve: true } })
    expect(elicitationAnswer(' YES ')).toEqual({ action: 'accept', content: { approve: true } })
    for (const answer of ['', 'y', 'no', 'yes please']) {
      expect(elicitationAnswer(answer), answer).toEqual({ action: 'decline' })
    }
  })
})
