import { afterEach, describe, expect, it, vi } from 'vitest'
import { getIdToken, registerWithEmail } from './firebase.ts'

/**
 * A stand-in for Firebase Auth's token cache: a token keeps the claims the
 * account had when it was issued, until a refresh is forced or it expires.
 * Here a "token" is just its claims as JSON.
 */
const fake = vi.hoisted(() => {
  interface FakeUser {
    displayName: string | null
    getIdToken: (forceRefresh?: boolean) => Promise<string>
  }
  const auth: { currentUser: FakeUser | null } = { currentUser: null }

  function createUser(): FakeUser {
    const user: FakeUser = {
      displayName: null,
      getIdToken: async (forceRefresh = false) => {
        if (forceRefresh) {
          cached = issue(user)
        }
        return cached
      },
    }
    const issue = ({ displayName }: FakeUser) =>
      JSON.stringify(displayName === null ? { uid: 'uid-1' } : { uid: 'uid-1', name: displayName })
    let cached = issue(user)
    return user
  }

  return { auth, createUser }
})

vi.mock('firebase/app', () => ({ getApps: () => [], getApp: () => ({}), initializeApp: () => ({}) }))
vi.mock('firebase/auth', () => ({
  getAuth: () => fake.auth,
  onAuthStateChanged: () => () => undefined,
  signInWithEmailAndPassword: async () => undefined,
  signOut: async () => undefined,
  createUserWithEmailAndPassword: async () => {
    const user = fake.createUser()
    fake.auth.currentUser = user
    return { user }
  },
  updateProfile: async (user: { displayName: string | null }, profile: { displayName: string }) => {
    user.displayName = profile.displayName
  },
}))
vi.mock('./env.ts', () => ({ readEnv: () => ({ firebase: {} }) }))

afterEach(() => {
  fake.auth.currentUser = null
})

describe('registerWithEmail', () => {
  it('leaves an ID token that carries the username, which the API needs to accept a post', async () => {
    await registerWithEmail({ email: 'new@example.invalid', password: 'long-enough-1', username: 'new_viewer' })

    const token = await getIdToken()

    expect(JSON.parse(token ?? '{}')).toEqual({ uid: 'uid-1', name: 'new_viewer' })
  })
})
