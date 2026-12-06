const HTTP_URL = /^https?:\/\//i
const PLAYER_TAGS = new Set(['himass', 'tanvuu'])

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

/**
 * Shape of a reel accepted for creation. `telemetry` carries numeric `fps` and `verticalRecoilDeg`;
 * `syncOffsetMs` and `summary` are optional. All telemetry is labelled sample data.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isEvidenceReelInput(value) {
  return Boolean(
    isRecord(value) &&
      typeof value.title === 'string' &&
      value.title.trim() &&
      typeof value.videoUrl === 'string' &&
      HTTP_URL.test(value.videoUrl) &&
      isRecord(value.telemetry) &&
      isFiniteNumber(value.telemetry.fps) &&
      value.telemetry.fps >= 0 &&
      isFiniteNumber(value.telemetry.verticalRecoilDeg) &&
      (value.telemetry.syncOffsetMs === undefined || isFiniteNumber(value.telemetry.syncOffsetMs)) &&
      (value.playerTag === undefined || PLAYER_TAGS.has(value.playerTag)),
  )
}
