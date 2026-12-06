/** @typedef {import('./agentTools.contract.js').BanTimelineComparison} BanTimelineComparison */

export const TOLERANCE_MS = 1000

/**
 * Pure comparison of two sample timestamps for the `compareBanTimeline` tool. It reports a numeric
 * difference only and makes no statement about any real person or event.
 * @param {ReadonlyArray<import('./agentTools.contract.js').BanTimelineRecord>} records
 * @param {{ reelId: string }} input
 * @returns {BanTimelineComparison}
 */
export function compareBanTimeline(records, input) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array')
  if (!input || typeof input.reelId !== 'string' || input.reelId === '') {
    throw new TypeError('reelId must be a non-empty string')
  }
  const record = records.find((candidate) => candidate.reelId === input.reelId)
  if (!record) throw new Error('No sample ban-log record for this reel')

  const logged = Date.parse(record.banLoggedAt)
  const proof = Date.parse(record.proofStartedAt)
  if (!Number.isFinite(logged) || !Number.isFinite(proof)) throw new Error('The record has an unreadable timestamp')

  const deltaMs = proof - logged
  return {
    reelId: record.reelId,
    banLoggedAt: record.banLoggedAt,
    proofStartedAt: record.proofStartedAt,
    deltaMs,
    withinToleranceMs: Math.abs(deltaMs) <= TOLERANCE_MS,
    toleranceMs: TOLERANCE_MS,
    sample: true,
  }
}
