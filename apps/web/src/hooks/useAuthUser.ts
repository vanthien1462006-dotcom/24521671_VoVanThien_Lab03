import { useEffect, useRef, useState } from 'react'
import type { AuthUser } from '../lib/firebase.ts'

export type SubscribeToAuth = (listener: (user: AuthUser | null) => void) => () => void

export interface AuthState {
  user: AuthUser | null
  /** False until the first auth state arrives, so the UI can avoid a signed-out flash. */
  ready: boolean
}

/**
 * Follows the auth state with exactly one subscription per mount. The subscribe
 * function is captured on the first render and the effect has no dependencies,
 * so re-renders (for example while typing in a form) never re-subscribe.
 */
export function useAuthUser(subscribe: SubscribeToAuth): AuthState {
  const [state, setState] = useState<AuthState>({ user: null, ready: false })
  const subscribeRef = useRef(subscribe)

  useEffect(() => {
    return subscribeRef.current((user) => {
      setState({ user, ready: true })
    })
  }, [])

  return state
}
