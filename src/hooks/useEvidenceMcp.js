import { useEffect } from 'react'
import { resolveModelContext, registerToolWithLifecycle } from './modelContextTools.js'
import { createRateLimiter } from './rateLimiter.js'
import { validateToolInput } from './validateToolInput.js'

const SEARCH_LIMIT = 100
const SEARCH_WINDOW_MS = 60000

const SEARCH_INPUT_SCHEMA = Object.freeze({
  type: 'object',
  properties: { player: { type: 'string', maxLength: 100, description: 'Optional player name filter' } },
  additionalProperties: false,
})

export function searchEvidenceClips(clips, player = '') {
  if (!Array.isArray(clips) || typeof player !== 'string') throw new TypeError('Invalid evidence search input')
  const query = player.trim().toLocaleLowerCase()
  return clips
    .filter((clip) => !query || String(clip.player || '').toLocaleLowerCase().includes(query))
    .slice(0, 20)
    .map(({ _id, title, player: playerName, tag }) => ({ _id, title, player: playerName, tag }))
}

/**
 * The read-only evidence search tool. Input is validated first and the tool allows at most 100 calls per
 * rolling minute, like the other read tools. It searches only the sample records loaded in the page.
 * @param {{ clips: unknown[], now?: () => number }} options
 */
export function createEvidenceSearchTool({ clips, now = Date.now }) {
  const limiter = createRateLimiter({ limit: SEARCH_LIMIT, windowMs: SEARCH_WINDOW_MS, now })
  return {
    name: 'searchEvidenceClips',
    description: 'Search the sample evidence archive by player name.',
    inputSchema: SEARCH_INPUT_SCHEMA,
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: (input) => {
      if (!limiter.tryAcquire()) {
        throw new Error(`Rate limit exceeded: searchEvidenceClips allows ${SEARCH_LIMIT} calls per minute. Try again shortly.`)
      }
      const { player = '' } = /** @type {{ player?: string }} */ (validateToolInput(SEARCH_INPUT_SCHEMA, input ?? {}))
      return searchEvidenceClips(clips, player)
    },
  }
}

export function useEvidenceMcp(clips) {
  useEffect(() => {
    const modelContext = resolveModelContext()
    if (!modelContext) return undefined
    return registerToolWithLifecycle(modelContext, createEvidenceSearchTool({ clips }))
  }, [clips])
}
