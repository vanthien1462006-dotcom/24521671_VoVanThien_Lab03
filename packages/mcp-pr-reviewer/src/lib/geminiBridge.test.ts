import { describe, expect, it, vi } from 'vitest'
import { MAX_ROUNDS, runReview, toGeminiFunctions } from './geminiBridge.ts'
import type { BridgeInteraction, InteractionRequest, McpToolsClient, McpToolInfo } from './geminiBridge.ts'

const readOnly = (name: string): McpToolInfo => ({
  name,
  description: `${name} tool`,
  inputSchema: { type: 'object', properties: { url: { type: 'string' } } },
  annotations: { readOnlyHint: true },
})

describe('toGeminiFunctions', () => {
  it('maps read-only snake_case MCP tools to function declarations', () => {
    const { functions, refused } = toGeminiFunctions([readOnly('get_pr_changes')])
    expect(functions).toEqual([
      {
        type: 'function',
        name: 'get_pr_changes',
        description: 'get_pr_changes tool',
        parameters: { type: 'object', properties: { url: { type: 'string' } } },
      },
    ])
    expect(refused).toEqual([])
  })

  it('refuses a tool that is not read-only or whose name is not snake_case', () => {
    const writer: McpToolInfo = { ...readOnly('propose_patch'), annotations: { readOnlyHint: false } }
    const unannotated: McpToolInfo = { name: 'list_files', inputSchema: { type: 'object' } }
    const { functions, refused } = toGeminiFunctions([writer, unannotated, readOnly('getPrChanges'), readOnly('get-vitals'), readOnly('ok_tool')])
    expect(functions.map((fn) => fn.name)).toEqual(['ok_tool'])
    expect(refused.map((item) => item.name)).toEqual(['propose_patch', 'list_files', 'getPrChanges', 'get-vitals'])
  })
})

function call(id: string, name: string, args: Record<string, unknown> = {}) {
  return { type: 'function_call' as const, id, name, arguments: args }
}

function fakeMcp(tools: McpToolInfo[] = [readOnly('get_pr_changes'), readOnly('get_web_vitals')]) {
  const callTool = vi.fn<McpToolsClient['callTool']>(({ name }) =>
    Promise.resolve({ content: [{ type: 'text', text: `${name} ok` }], structuredContent: { tool: name } }),
  )
  const mcp: McpToolsClient = { listTools: () => Promise.resolve({ tools }), callTool }
  return { mcp, callTool }
}

function scriptedGenai(replies: BridgeInteraction[]) {
  const requests: InteractionRequest[] = []
  const create = vi.fn((request: InteractionRequest) => {
    requests.push(request)
    const reply = replies[Math.min(requests.length - 1, replies.length - 1)]
    return Promise.resolve(reply ?? { id: 'none', steps: [] })
  })
  return { genai: { interactions: { create } }, create, requests }
}

describe('runReview', () => {
  it('executes each function call through MCP and returns the results to the same interaction chain', async () => {
    const { mcp, callTool } = fakeMcp()
    const { genai, requests } = scriptedGenai([
      { id: 'i1', steps: [call('c1', 'get_pr_changes', { baseSha: 'a' }), call('c2', 'get_web_vitals', { url: 'u' })] },
      { id: 'i2', output_text: 'Looks fine.', steps: [{ type: 'model_output' }] },
    ])
    const result = await runReview({ genai, mcp, model: 'test-model', prompt: 'Review this PR' })

    expect(result).toMatchObject({ text: 'Looks fine.', rounds: 2, stoppedBy: 'done' })
    expect(callTool.mock.calls.map(([request]) => request)).toEqual([
      { name: 'get_pr_changes', arguments: { baseSha: 'a' } },
      { name: 'get_web_vitals', arguments: { url: 'u' } },
    ])
    expect(requests[0]).toMatchObject({ model: 'test-model', input: 'Review this PR' })
    expect(requests[0]?.tools?.map((tool) => tool.name)).toEqual(['get_pr_changes', 'get_web_vitals'])
    expect(requests[1]).toMatchObject({
      model: 'test-model',
      previous_interaction_id: 'i1',
      input: [
        { type: 'function_result', call_id: 'c1', name: 'get_pr_changes', is_error: false },
        { type: 'function_result', call_id: 'c2', name: 'get_web_vitals', is_error: false },
      ],
    })
    const first = requests[1]?.input
    expect(Array.isArray(first) && first[0]?.result).toBe(JSON.stringify({ tool: 'get_pr_changes' }))
  })

  it('stops when the model asks for no function', async () => {
    const { mcp, callTool } = fakeMcp()
    const { genai, create } = scriptedGenai([{ id: 'i1', output_text: 'Nothing to check.', steps: [] }])
    const result = await runReview({ genai, mcp, model: 'm', prompt: 'p' })
    expect(result).toMatchObject({ rounds: 1, stoppedBy: 'done', text: 'Nothing to check.' })
    expect(create).toHaveBeenCalledTimes(1)
    expect(callTool).not.toHaveBeenCalled()
  })

  it('stops at 15 rounds even when the model keeps calling tools', async () => {
    const { mcp } = fakeMcp()
    const { genai, create } = scriptedGenai([{ id: 'loop', steps: [call('c', 'get_pr_changes')] }])
    const result = await runReview({ genai, mcp, model: 'm', prompt: 'p', maxRounds: 100 })
    expect(MAX_ROUNDS).toBe(15)
    expect(create).toHaveBeenCalledTimes(15)
    expect(result).toMatchObject({ rounds: 15, stoppedBy: 'max_rounds' })
  })

  it('never executes a tool that was not offered, and tells the model so', async () => {
    const writer: McpToolInfo = { ...readOnly('propose_a11y_patch'), annotations: { readOnlyHint: false } }
    const { mcp, callTool } = fakeMcp([readOnly('get_pr_changes'), writer])
    const { genai, requests } = scriptedGenai([
      { id: 'i1', steps: [call('c1', 'propose_a11y_patch', { path: 'x' })] },
      { id: 'i2', output_text: 'done', steps: [] },
    ])
    await runReview({ genai, mcp, model: 'm', prompt: 'p' })
    expect(callTool).not.toHaveBeenCalled()
    expect(requests[0]?.tools?.map((tool) => tool.name)).toEqual(['get_pr_changes'])
    expect(requests[1]?.input).toEqual([
      { type: 'function_result', call_id: 'c1', name: 'propose_a11y_patch', is_error: true, result: 'This tool is not available.' },
    ])
  })

  it('passes an MCP isError result back as is_error and a thrown call as an error text', async () => {
    const { mcp, callTool } = fakeMcp()
    callTool
      .mockResolvedValueOnce({ isError: true, content: [{ type: 'text', text: '2 violations' }] })
      .mockRejectedValueOnce(new Error('socket hang up'))
    const { genai, requests } = scriptedGenai([
      { id: 'i1', steps: [call('c1', 'get_web_vitals'), call('c2', 'get_pr_changes')] },
      { id: 'i2', output_text: 'ok', steps: [] },
    ])
    const result = await runReview({ genai, mcp, model: 'm', prompt: 'p' })
    expect(requests[1]?.input).toEqual([
      { type: 'function_result', call_id: 'c1', name: 'get_web_vitals', is_error: true, result: '2 violations' },
      { type: 'function_result', call_id: 'c2', name: 'get_pr_changes', is_error: true, result: 'The tool call failed.' },
    ])
    expect(result.toolCalls).toEqual([
      { name: 'get_web_vitals', isError: true },
      { name: 'get_pr_changes', isError: true },
    ])
  })
})
