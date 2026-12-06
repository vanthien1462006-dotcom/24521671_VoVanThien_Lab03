import { banTimeline } from '../data/banTimeline.js'
import { compareBanTimeline } from './compareBanTimeline.js'
import { queryEvidenceTelemetry } from './queryTelemetry.js'
import { createRateLimiter } from './rateLimiter.js'
import { requestApproval } from './requestApproval.js'
import { validateToolInput } from './validateToolInput.js'

/** @typedef {import('./agentTools.contract.js').AgentTool} AgentTool */
/** @typedef {import('./agentTools.contract.js').ToolClient} ToolClient */

const READ_LIMIT = 100
const READ_WINDOW_MS = 60000
const APPEALS_ROOM = 'appeals'

const REEL_ID_SCHEMA = Object.freeze({
  type: 'string',
  minLength: 1,
  maxLength: 64,
  pattern: '[A-Za-z0-9_-]+',
  description: 'Reel id, 1-64 characters from A-Z, a-z, 0-9, underscore and hyphen.',
})

const REEL_INPUT_SCHEMA = Object.freeze({
  type: 'object',
  properties: { reelId: REEL_ID_SCHEMA },
  required: ['reelId'],
  additionalProperties: false,
})

const DRAFT_INPUT_SCHEMA = Object.freeze({
  type: 'object',
  properties: {
    reelId: REEL_ID_SCHEMA,
    verifiedData: {
      type: 'string',
      minLength: 1,
      maxLength: 1000,
      description: 'Facts the user has verified, as plain text. It is shown to a human before anything is staged.',
    },
  },
  required: ['reelId', 'verifiedData'],
  additionalProperties: false,
})

function abortError() {
  return new DOMException('Tool execution canceled', 'AbortError')
}

/**
 * Builds the three Homework 2 tools. Input is validated and cleaned first; the read tools are rate
 * limited; the mutating tool changes state only after a human approves the exact text it will stage.
 * Nothing here reads chat messages, makes a network request or evaluates agent-supplied text.
 * @param {{
 *   reels: ReadonlyArray<import('../components/recoilTelemetry.contract.js').TelemetryReel>,
 *   dispatch: (action: import('../context/appReducer.contract.js').AppAction) => void,
 *   gate: import('./agentTools.contract.js').ApprovalGate,
 *   banRecords?: ReadonlyArray<import('./agentTools.contract.js').BanTimelineRecord>,
 *   createId?: () => string,
 *   now?: () => number,
 * }} options
 * @returns {AgentTool[]}
 */
export function createAgentTools({
  reels,
  dispatch,
  gate,
  banRecords = banTimeline,
  createId = () => globalThis.crypto.randomUUID(),
  now = Date.now,
}) {
  /** Read tools share one rule: a limiter per tool, checked before any work is done. */
  function readTool({ name, description, run }) {
    const limiter = createRateLimiter({ limit: READ_LIMIT, windowMs: READ_WINDOW_MS, now })
    return {
      name,
      description,
      inputSchema: REEL_INPUT_SCHEMA,
      annotations: { readOnlyHint: true },
      execute: (input) => {
        if (!limiter.tryAcquire()) {
          throw new Error(`Rate limit exceeded: ${name} allows ${READ_LIMIT} calls per minute. Try again shortly.`)
        }
        return run(validateToolInput(REEL_INPUT_SCHEMA, input))
      },
    }
  }

  /** @type {AgentTool} */
  const draftCommunityAppeal = {
    name: 'draftCommunityAppeal',
    description:
      'Stage a draft appeal in the chat composer for a person to read, edit and send. It sends nothing and makes no network request. A person must approve the exact draft text first.',
    inputSchema: DRAFT_INPUT_SCHEMA,
    annotations: { readOnlyHint: false, untrustedContentHint: true },
    execute: async (input, client) => {
      const { reelId, verifiedData } = /** @type {{ reelId: string, verifiedData: string }} */ (
        validateToolInput(DRAFT_INPUT_SCHEMA, input)
      )
      if (!reels.some((reel) => reel._id === reelId)) throw new Error('Reel not found')
      if (client?.signal?.aborted) throw abortError()

      const text = `Appeal regarding reel ${reelId}.\n\nVerified data provided: ${verifiedData}`
      const approved = await requestApproval(
        client,
        { title: 'Stage this appeal draft in the chat composer?', payload: text },
        gate,
      )
      if (!approved) return { status: 'canceled', message: 'Canceled. No draft was staged.' }
      // The human may have taken a while; a call cancelled in the meantime must not act.
      if (client?.signal?.aborted) throw abortError()

      const draftId = createId()
      dispatch({ type: 'SET_ACTIVE_ROOM', roomId: APPEALS_ROOM })
      dispatch({ type: 'SET_APPEAL_DRAFT', id: draftId, reelId, text })
      return { status: 'staged', draftId, reelId }
    },
  }

  return [
    readTool({
      name: 'queryEvidenceTelemetry',
      description:
        'Read the sample telemetry of one reel: frame rate, its stability badge, vertical recoil and sync offset. All values are synthetic sample data, not verified match telemetry.',
      run: (input) => queryEvidenceTelemetry(reels, /** @type {{ reelId: string }} */ (input)),
    }),
    readTool({
      name: 'compareBanTimeline',
      description:
        'Compare two timestamps from the synthetic sample ban log of one reel and report the numeric difference in milliseconds. It makes no statement about any real person or event.',
      run: (input) => compareBanTimeline(banRecords, /** @type {{ reelId: string }} */ (input)),
    }),
    draftCommunityAppeal,
  ]
}
