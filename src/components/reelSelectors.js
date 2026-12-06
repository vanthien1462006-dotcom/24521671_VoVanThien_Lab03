/** @typedef {import('./recoilTelemetry.contract.js').TelemetryReel} TelemetryReel */
/** @typedef {import('./recoilTelemetry.contract.js').ReelFilter} ReelFilter */
/** @typedef {import('./recoilTelemetry.contract.js').ReelFilterOptions} ReelFilterOptions */

const ALL = 'all'

/**
 * Selects reels by player tag and stage. `'all'` disables a filter. Pure: the input is never changed,
 * order is kept, and the same array is returned when nothing is filtered.
 * @param {readonly TelemetryReel[]} reels
 * @param {ReelFilter} filter
 * @returns {readonly TelemetryReel[]}
 */
export function filterReels(reels, filter) {
  if (!Array.isArray(reels)) throw new TypeError('reels must be an array')
  if (!filter || typeof filter.player !== 'string' || typeof filter.stage !== 'string') {
    throw new TypeError('filter must have string player and stage values')
  }
  const { player, stage } = filter
  if (player === ALL && stage === ALL) return reels
  return reels.filter(
    (reel) => (player === ALL || reel.playerTag === player) && (stage === ALL || reel.stage === stage),
  )
}

/**
 * Lists the filter values present in the reels.
 * @param {readonly TelemetryReel[]} reels
 * @returns {ReelFilterOptions}
 */
export function listReelFilterOptions(reels) {
  if (!Array.isArray(reels)) throw new TypeError('reels must be an array')
  const players = new Set()
  const stages = new Set()
  for (const reel of reels) {
    if (reel.playerTag) players.add(reel.playerTag)
    if (reel.stage) stages.add(reel.stage)
  }
  return { players: [...players].toSorted(), stages: [...stages].toSorted() }
}
