import { getApp, getApps, initializeApp } from 'firebase/app'
import type { FirebaseApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import type { Auth, User } from 'firebase/auth'
import type { CredentialInput, RegistrationInput } from '../types/auth.ts'
import { readEnv } from './env.ts'

/** The small, serialisable view of a signed-in user that the UI needs. */
export interface AuthUser {
  uid: string
  displayName: string | null
  email: string | null
}

function toAuthUser(user: User): AuthUser {
  return { uid: user.uid, displayName: user.displayName, email: user.email }
}

function getFirebaseApp(): FirebaseApp {
  const existing = getApps()[0]
  if (existing) {
    return getApp()
  }
  return initializeApp(readEnv().firebase)
}

/** Initialises Firebase on first use, so importing this module never needs the environment. */
export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp())
}

/** Subscribes to auth state changes and returns the unsubscribe function. */
export function subscribeToAuth(listener: (user: AuthUser | null) => void): () => void {
  return onAuthStateChanged(getFirebaseAuth(), (user) => {
    listener(user ? toAuthUser(user) : null)
  })
}

export async function signInWithEmail(input: CredentialInput): Promise<void> {
  await signInWithEmailAndPassword(getFirebaseAuth(), input.email, input.password)
}

export async function registerWithEmail(input: RegistrationInput): Promise<void> {
  const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), input.email, input.password)
  await updateProfile(credential.user, { displayName: input.username })
  // The token issued at sign-up predates the username, and the API reads it from the `name` claim.
  await credential.user.getIdToken(true)
}

/** The current user's ID token, or undefined when nobody is signed in. Firebase refreshes it when it is close to expiry. */
export async function getIdToken(): Promise<string | undefined> {
  return getFirebaseAuth().currentUser?.getIdToken()
}

export async function signOutUser(): Promise<void> {
  await signOut(getFirebaseAuth())
}
