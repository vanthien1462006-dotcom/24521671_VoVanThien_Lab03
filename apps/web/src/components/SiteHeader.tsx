import type { AuthUser } from '../lib/firebase.ts'

export interface SiteHeaderProps {
  user: AuthUser | null
  /** False until the first auth state is known, so no signed-out flash is shown. */
  ready: boolean
  onSignInClick: () => void
  onSignOutClick: () => void
}

export function SiteHeader({ user, ready, onSignInClick, onSignOutClick }: SiteHeaderProps) {
  const name = user?.displayName ?? user?.email ?? 'Signed in'

  return (
    <header>
      <p>Lab 6 Evidence Feed</p>
      <nav aria-label="Account">
        {!ready ? null : user ? (
          <>
            <span>{name}</span>
            <button type="button" onClick={onSignOutClick}>
              Sign out
            </button>
          </>
        ) : (
          <button type="button" onClick={onSignInClick}>
            Sign in
          </button>
        )}
      </nav>
    </header>
  )
}
