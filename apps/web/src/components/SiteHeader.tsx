import type { AuthUser } from '../lib/firebase.ts'
import type { View } from '../shell/resolveView.ts'

export interface SiteHeaderProps {
  user: AuthUser | null
  /** False until the first auth state is known, so no signed-out flash is shown. */
  ready: boolean
  onSignInClick: () => void
  onSignOutClick: () => void
  /** The view on screen; its link is marked as the current page. */
  view?: View
}

const VIEW_LINKS: ReadonlyArray<{ view: View; href: string; label: string }> = [
  { view: 'feed', href: '#feed', label: 'Evidence feed' },
  { view: 'streak', href: '#streak', label: 'Streak tracker' },
]

export function SiteHeader({ user, ready, onSignInClick, onSignOutClick, view = 'feed' }: SiteHeaderProps) {
  const name = user?.displayName ?? user?.email ?? 'Signed in'

  return (
    <header>
      <p>Lab 6 Evidence Feed</p>
      <nav aria-label="Views">
        <ul>
          {VIEW_LINKS.map((link) => (
            <li key={link.view}>
              <a href={link.href} aria-current={view === link.view ? 'page' : undefined}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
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
