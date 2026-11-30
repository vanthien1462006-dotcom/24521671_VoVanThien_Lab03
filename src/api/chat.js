const VITE_ENV = import.meta.env || {}
const API_BASE_URL = VITE_ENV.VITE_API_BASE_URL || 'http://localhost:3001'

export async function sendChatMessage({ roomId, text, idToken, signal }) {
  const response = await fetch(`${API_BASE_URL}/api/v2/chat/messages`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}`, Accept: 'application/json' },
    body: JSON.stringify({ roomId, text }),
  })
  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    throw new Error(result.error || `Could not send message (${response.status})`)
  }
  return response.json()
}
