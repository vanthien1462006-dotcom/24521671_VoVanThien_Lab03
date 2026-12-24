/**
 * Bridges MCP tools to the Gemini Interactions API (`@google/genai` 3.12.0). The shapes below
 * are the subset of the installed types the bridge uses: `FunctionT` declarations, the
 * `function_call` step of a reply and the `function_result` step sent back with
 * `previous_interaction_id`.
 */

/** Hard ceiling on model rounds (Bonus 3 invariant 5). */
export const MAX_ROUNDS = 15
const TOOL_NAME = /^[a-z][a-z0-9_]*$/
const MAX_RESULT_CHARS = 20_000

export interface McpToolInfo {
  name: string
  description?: string
  inputSchema: Record<string, unknown>
  annotations?: { readOnlyHint?: boolean }
}

export interface McpCallResult {
  content?: unknown
  structuredContent?: unknown
  isError?: boolean
}

/** The part of an MCP client the bridge uses. */
export interface McpToolsClient {
  listTools(): Promise<{ tools: McpToolInfo[] }>
  callTool(request: { name: string; arguments: Record<string, unknown> }): Promise<McpCallResult>
}

export interface FunctionDeclaration {
  type: 'function'
  name: string
  description?: string
  parameters: Record<string, unknown>
}

export interface FunctionResultInput {
  type: 'function_result'
  call_id: string
  name: string
  is_error: boolean
  result: string
}

export interface InteractionRequest {
  model: string
  input: string | FunctionResultInput[]
  tools?: FunctionDeclaration[]
  previous_interaction_id?: string
  system_instruction?: string
}

export type BridgeStep =
  | { type: 'function_call'; id: string; name: string; arguments: Record<string, unknown> }
  | { type: string; [key: string]: unknown }

export interface BridgeInteraction {
  id: string
  output_text?: string
  steps: BridgeStep[]
}

/** The part of a `GoogleGenAI` client the bridge uses. */
export interface InteractionsClient {
  interactions: { create(request: InteractionRequest): Promise<BridgeInteraction> }
}

/**
 * Turns an MCP tool list into Gemini function declarations. Only read-only tools with a
 * snake_case name are offered; the others are listed in `refused` and never reach the model.
 */
export function toGeminiFunctions(tools: readonly McpToolInfo[]): {
  functions: FunctionDeclaration[]
  refused: Array<{ name: string; reason: string }>
} {
  const functions: FunctionDeclaration[] = []
  const refused: Array<{ name: string; reason: string }> = []
  for (const tool of tools) {
    if (tool.annotations?.readOnlyHint !== true) {
      refused.push({ name: tool.name, reason: 'not marked readOnlyHint: true' })
    } else if (!TOOL_NAME.test(tool.name)) {
      refused.push({ name: tool.name, reason: 'name is not snake_case' })
    } else {
      functions.push({
        type: 'function',
        name: tool.name,
        ...(tool.description === undefined ? {} : { description: tool.description }),
        parameters: tool.inputSchema,
      })
    }
  }
  return { functions, refused }
}

function isFunctionCall(step: BridgeStep): step is Extract<BridgeStep, { type: 'function_call' }> {
  return step.type === 'function_call' && typeof step.id === 'string' && typeof step.name === 'string'
}

function textOf(content: unknown): string {
  if (!Array.isArray(content)) {
    return ''
  }
  return content
    .map((block: unknown) =>
      typeof block === 'object' && block !== null && 'text' in block && typeof block.text === 'string' ? block.text : '',
    )
    .join('\n')
}

/** Tool output is data for the model, capped so one tool cannot flood the context. */
function resultText(result: McpCallResult): string {
  const text = result.structuredContent === undefined ? textOf(result.content) : JSON.stringify(result.structuredContent)
  return text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)} [truncated]` : text
}

export interface ReviewRun {
  text: string
  rounds: number
  stoppedBy: 'done' | 'max_rounds'
  toolCalls: Array<{ name: string; isError: boolean }>
  refused: Array<{ name: string; reason: string }>
}

export interface RunReviewOptions {
  genai: InteractionsClient
  mcp: McpToolsClient
  model: string
  prompt: string
  systemInstruction?: string
  /** Lowered to `MAX_ROUNDS` when larger. */
  maxRounds?: number
}

/**
 * Runs the review loop: one `interactions.create` per round, each function call executed
 * through MCP and answered with a `function_result`. Stops when the model asks for no
 * function or after `MAX_ROUNDS` rounds.
 */
export async function runReview({ genai, mcp, model, prompt, systemInstruction, maxRounds = MAX_ROUNDS }: RunReviewOptions): Promise<ReviewRun> {
  const limit = Math.max(1, Math.min(maxRounds, MAX_ROUNDS))
  const { functions, refused } = toGeminiFunctions((await mcp.listTools()).tools)
  const offered = new Set(functions.map((fn) => fn.name))
  const toolCalls: ReviewRun['toolCalls'] = []
  const base = { model, tools: functions, ...(systemInstruction === undefined ? {} : { system_instruction: systemInstruction }) }

  let reply = await genai.interactions.create({ ...base, input: prompt })
  let rounds = 1
  for (;;) {
    const calls = reply.steps.filter(isFunctionCall)
    if (calls.length === 0) {
      return { text: reply.output_text ?? '', rounds, stoppedBy: 'done', toolCalls, refused }
    }
    if (rounds >= limit) {
      return { text: reply.output_text ?? '', rounds, stoppedBy: 'max_rounds', toolCalls, refused }
    }
    const results: FunctionResultInput[] = []
    for (const call of calls) {
      const answer = { type: 'function_result' as const, call_id: call.id, name: call.name }
      if (!offered.has(call.name)) {
        results.push({ ...answer, is_error: true, result: 'This tool is not available.' })
        continue
      }
      try {
        const result = await mcp.callTool({ name: call.name, arguments: call.arguments })
        const isError = result.isError === true
        toolCalls.push({ name: call.name, isError })
        results.push({ ...answer, is_error: isError, result: resultText(result) })
      } catch {
        toolCalls.push({ name: call.name, isError: true })
        results.push({ ...answer, is_error: true, result: 'The tool call failed.' })
      }
    }
    reply = await genai.interactions.create({ ...base, input: results, previous_interaction_id: reply.id })
    rounds += 1
  }
}
