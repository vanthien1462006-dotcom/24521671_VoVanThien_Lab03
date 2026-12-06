/** @typedef {import('./recoilTelemetry.contract.js').TelemetryBadge} TelemetryBadge */

const NOMINAL_MIN_FPS = 59.4
const MARGINAL_MIN_FPS = 55

/**
 * Classifies a handcam frame rate for the telemetry HUD.
 * @param {number} fps A finite, non-negative frame rate.
 * @returns {TelemetryBadge}
 */
export function getTelemetryBadge(fps) {
  if (typeof fps !== 'number' || !Number.isFinite(fps) || fps < 0) {
    throw new TypeError('fps must be a finite, non-negative number')
  }
  if (fps >= NOMINAL_MIN_FPS) return 'NOMINAL'
  if (fps >= MARGINAL_MIN_FPS) return 'MARGINAL'
  return 'DESYNC'
}
