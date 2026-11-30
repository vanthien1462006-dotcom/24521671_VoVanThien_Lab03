const HTTP_URL = /^https?:\/\//i

export function isEvidenceReelInput(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof value.title === 'string' &&
      value.title.trim() &&
      typeof value.videoUrl === 'string' &&
      HTTP_URL.test(value.videoUrl) &&
      value.telemetry &&
      typeof value.telemetry === 'object' &&
      !Array.isArray(value.telemetry),
  )
}
