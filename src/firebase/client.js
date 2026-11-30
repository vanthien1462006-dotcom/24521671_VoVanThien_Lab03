import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'

const VITE_ENV = import.meta.env || {}
const config = Object.freeze({
  apiKey: VITE_ENV.VITE_FIREBASE_API_KEY,
  authDomain: VITE_ENV.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: VITE_ENV.VITE_FIREBASE_PROJECT_ID,
  appId: VITE_ENV.VITE_FIREBASE_APP_ID,
})

export function isFirebaseConfigured() {
  return Object.values(config).every(Boolean)
}

export function getFirebaseAuth() {
  if (!isFirebaseConfigured()) return null
  const app = getApps().length ? getApp() : initializeApp(config)
  return getAuth(app)
}

export { GoogleAuthProvider }
