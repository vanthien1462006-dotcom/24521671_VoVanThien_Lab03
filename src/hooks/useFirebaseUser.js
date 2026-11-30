import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { getFirebaseAuth, GoogleAuthProvider } from '../firebase/client.js'

export function useFirebaseUser() {
  const auth = getFirebaseAuth()
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!auth) {
      return undefined
    }
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setAuthReady(true)
    }, () => {
      setError('Could not read the Firebase sign-in state.')
      setAuthReady(true)
    })
  }, [auth])

  async function signIn() {
    if (!auth) return
    setError('')
    try {
      await signInWithPopup(auth, new GoogleAuthProvider())
    } catch {
      setError('Sign-in was not completed.')
    }
  }

  async function signOutUser() {
    if (!auth) return
    setError('')
    try {
      await signOut(auth)
    } catch {
      setError('Sign-out could not be completed.')
    }
  }

  return { user, ready: !auth || authReady, error, signIn, signOut: signOutUser, configured: Boolean(auth) }
}
