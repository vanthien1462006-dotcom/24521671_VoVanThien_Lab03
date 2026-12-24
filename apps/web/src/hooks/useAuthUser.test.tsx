import { act, cleanup, renderHook } from '@testing-library/react'
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AuthUser } from '../lib/firebase.ts'
import { useAuthUser } from './useAuthUser.ts'

type Listener = (user: AuthUser | null) => void

function createFakeAuth() {
  let listener: Listener | undefined
  const unsubscribe = vi.fn()
  const subscribe = vi.fn((next: Listener) => {
    listener = next
    return unsubscribe
  })
  return {
    subscribe,
    unsubscribe,
    emit(user: AuthUser | null) {
      act(() => {
        listener?.(user)
      })
    },
  }
}

const sampleUser: AuthUser = { uid: 'uid-1', displayName: 'sample_user', email: 'sample@example.com' }

afterEach(() => {
  cleanup()
})

describe('useAuthUser', () => {
  it('starts as not ready with no user, then follows the subscription', () => {
    const auth = createFakeAuth()
    const { result } = renderHook(() => useAuthUser(auth.subscribe))
    expect(result.current).toEqual({ user: null, ready: false })

    auth.emit(sampleUser)
    expect(result.current).toEqual({ user: sampleUser, ready: true })

    auth.emit(null)
    expect(result.current).toEqual({ user: null, ready: true })
  })

  it('subscribes once across 10 re-renders with changed unrelated props', () => {
    const auth = createFakeAuth()
    const { rerender } = renderHook(({ username }: { username: string }) => {
      void username
      return useAuthUser(auth.subscribe)
    }, { initialProps: { username: '' } })

    for (let index = 1; index <= 10; index += 1) {
      rerender({ username: `typed-${index}` })
    }

    expect(auth.subscribe).toHaveBeenCalledTimes(1)
    expect(auth.unsubscribe).not.toHaveBeenCalled()
  })

  it('subscribes once even when the caller passes a new function every render', () => {
    const auth = createFakeAuth()
    const { rerender } = renderHook(() => useAuthUser((listener) => auth.subscribe(listener)))

    rerender()
    rerender()

    expect(auth.subscribe).toHaveBeenCalledTimes(1)
  })

  it('calls the unsubscribe function exactly once on unmount', () => {
    const auth = createFakeAuth()
    const { unmount } = renderHook(() => useAuthUser(auth.subscribe))

    unmount()

    expect(auth.unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('under StrictMode every subscription is matched by an unsubscribe', () => {
    const auth = createFakeAuth()
    const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>
    const { unmount } = renderHook(() => useAuthUser(auth.subscribe), { wrapper })

    unmount()

    expect(auth.unsubscribe).toHaveBeenCalledTimes(auth.subscribe.mock.calls.length)
  })
})
