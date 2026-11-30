const VITE_ENV = import.meta.env || {}
const API_BASE_URL = VITE_ENV.VITE_API_BASE_URL || 'http://localhost:3001'

export async function fetchReels({ signal } = {}) {
  const response = await fetch(`${API_BASE_URL}/api/v2/reels`, { signal })
  if (!response.ok) throw new Error(`Could not load reels (${response.status})`)
  const result = await response.json()
  return Array.isArray(result) ? result : result.reels
}

export async function endorseReel(id, { signal } = {}) {
  const response = await fetch(`${API_BASE_URL}/api/v2/reels/${encodeURIComponent(id)}/endorse`, {
    method: 'PATCH',
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`Could not endorse reel (${response.status})`)
  return response.json()
}
