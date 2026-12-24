import type { ModelMessage, ToolApprovalResponse } from 'ai'
import type { QaAgent } from './qaAgent.ts'

/** What the human sees before answering. It is shown as data, never run. */
export interface ApprovalDetails {
  approvalId: string
  toolName: string
  input: unknown
  reason?: string
}

export interface Decision {
  approvalId: string
  toolName: string
  approved: boolean
}

export interface RunQaAgentOptions {
  agent: QaAgent
  prompt: string
  /** Resolves to `true` only when a person approved. Anything else, or a thrown error, is a denial. */
  askUser: (details: ApprovalDetails) => Promise<boolean>
  /** Upper bound on generate calls that end with approval requests. Default 5. */
  maxApprovalRounds?: number
}

export interface RunQaAgentOutcome {
  text: string
  decisions: Decision[]
  stoppedBy: 'finished' | 'approval-limit'
}

const DEFAULT_APPROVAL_ROUNDS = 5

async function askSafely(
  askUser: RunQaAgentOptions['askUser'],
  details: ApprovalDetails,
): Promise<boolean> {
  try {
    return (await askUser(details)) === true
  } catch {
    return false
  }
}

/**
 * Runs the agent. Each time `generate` returns `tool-approval-request` parts it
 * asks the human, appends the answers as a `tool` message, and calls `generate`
 * again. It stops when no request is pending, or after `maxApprovalRounds` rounds.
 * Requests left unanswered at the bound are never approved, so the tool does not run.
 */
export async function runQaAgent({
  agent,
  prompt,
  askUser,
  maxApprovalRounds = DEFAULT_APPROVAL_ROUNDS,
}: RunQaAgentOptions): Promise<RunQaAgentOutcome> {
  const messages: ModelMessage[] = [{ role: 'user', content: prompt }]
  const decisions: Decision[] = []

  for (let round = 0; ; round += 1) {
    const result = await agent.generate({ messages })
    messages.push(...result.responseMessages)

    const requests = []
    for (const part of result.content) {
      if (part.type === 'tool-approval-request' && part.isAutomatic !== true) {
        requests.push(part)
      }
    }
    if (requests.length === 0) {
      return { text: result.text, decisions, stoppedBy: 'finished' }
    }
    if (round >= maxApprovalRounds) {
      return { text: result.text, decisions, stoppedBy: 'approval-limit' }
    }

    const responses: ToolApprovalResponse[] = []
    for (const request of requests) {
      const details: ApprovalDetails = {
        approvalId: request.approvalId,
        toolName: request.toolCall.toolName,
        input: request.toolCall.input,
        ...(request.reason === undefined ? {} : { reason: request.reason }),
      }
      const approved = await askSafely(askUser, details)
      decisions.push({ approvalId: request.approvalId, toolName: details.toolName, approved })
      responses.push({
        type: 'tool-approval-response',
        approvalId: request.approvalId,
        approved,
        ...(approved ? {} : { reason: 'The person did not approve this change' }),
      })
    }
    messages.push({ role: 'tool', content: responses })
  }
}
