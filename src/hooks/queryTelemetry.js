import { getTelemetryBadge } from '../components/telemetryBadge.js'

/** @typedef {import('./agentTools.contract.js').TelemetryQueryResult} TelemetryQueryResult */

/**
 * Pure read of one reel's telemetry for the `queryEvidenceTelemetry` tool. The tool layer validates the
 * schema first; this function still rejects malformed input rather than trust its caller.
 * @param {ReadonlyArray<import('../components/recoilTelemetry.contract.js').TelemetryReel>} reels
 * @param {{ reelId: string }} input
 * @returns {TelemetryQueryResult}
 */
export function queryEvidenceTelemetry(reels, input) {
  if (!Array.isArray(reels)) throw new TypeError('reels must be an array')
  if (!input || typeof input.reelId !== 'string' || input.reelId === '') {
    throw new TypeError('reelId must be a non-empty string')
  }
  const reel = reels.find((candidate) => candidate._id === input.reelId)
  if (!reel) throw new Error('Reel not found')

  const telemetry = reel.telemetry
  if (!Number.isFinite(telemetry?.fps) || telemetry.fps < 0 || !Number.isFinite(telemetry.verticalRecoilDeg)) {
    throw new Error('This reel has no telemetry')
  }
  return {
    reelId: reel._id,
    title: reel.title,
    fps: telemetry.fps,
    fpsStability: getTelemetryBadge(telemetry.fps),
    verticalRecoilDeg: telemetry.verticalRecoilDeg,
    syncOffsetMs: Number.isFinite(telemetry.syncOffsetMs) ? telemetry.syncOffsetMs : 0,
    sample: true,
  }
}
