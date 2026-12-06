const VITE_ENV = import.meta.env || {}
const API_BASE_URL = VITE_ENV.VITE_API_BASE_URL || ''

/**
 * @param {{ signal?: AbortSignal, fetchFn?: typeof fetch }} [options]
 */
export async function fetchReels({ signal, fetchFn = globalThis.fetch } = {}) {
  const response = await fetchFn(`${API_BASE_URL}/api/v2/reels`, { signal })
  if (!response.ok) throw new Error(`Could not load reels (${response.status})`)
  const result = await response.json()
  return Array.isArray(result) ? result : result.reels
}

/**
 * Endorses a reel for the signed-in user. A 409 is not an error: the user already endorsed this reel.
 * @param {{ id: string, idToken: string, signal?: AbortSignal, fetchFn?: typeof fetch }} options
 * @returns {Promise<import('../components/recoilTelemetry.contract.js').EndorseResult>}
 */
export async function endorseReel({ id, idToken, signal, fetchFn = globalThis.fetch } = {}) {
  if (typeof id !== 'string' || id === '') throw new TypeError('A reel id is required')
  if (typeof idToken !== 'string' || idToken === '') throw new TypeError('A Firebase ID token is required')
  const response = await fetchFn(`${API_BASE_URL}/api/v2/reels/${encodeURIComponent(id)}/endorse`, {
    method: 'PATCH',
    signal,
    headers: { Accept: 'application/json', Authorization: `Bearer ${idToken}` },
  })
  if (response.status === 409) return { reel: null, alreadyEndorsed: true }
  if (!response.ok) throw new Error(`Could not endorse reel (${response.status})`)
  return { reel: await response.json(), alreadyEndorsed: false }
}
