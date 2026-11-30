import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

function getAdminAuth() {
  const app = getApps()[0] || initializeApp({ credential: applicationDefault() })
  return getAuth(app)
}

export function createVerifyFirebaseToken({ auth = getAdminAuth() } = {}) {
  return async function verifyFirebaseToken(request, response, next) {
    const authorization = request.get('authorization') || ''
    const match = /^Bearer\s+(.+)$/i.exec(authorization)
    if (!match) return response.status(401).json({ error: 'Bearer token required' })
    try {
      request.user = await auth.verifyIdToken(match[1])
      return next()
    } catch {
      return response.status(401).json({ error: 'Invalid authentication token' })
    }
  }
}

export const verifyFirebaseToken = createVerifyFirebaseToken()
