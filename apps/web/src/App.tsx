import { useState, useSyncExternalStore } from 'react'
import { AuthDialog } from './components/AuthDialog.tsx'
import type { AuthSubmission } from './components/AuthDialog.tsx'
import { FeedPage } from './components/FeedPage.tsx'
import { SiteHeader } from './components/SiteHeader.tsx'
import { StreakPage } from './components/StreakPage.tsx'
import { useAuthUser } from './hooks/useAuthUser.ts'
import type { SubscribeToAuth } from './hooks/useAuthUser.ts'
import { readEnv } from './lib/env.ts'
import type { PublicConfig } from './lib/env.ts'
import { registerWithEmail, signInWithEmail, signOutUser, subscribeToAuth } from './lib/firebase.ts'
import { resolveView } from './shell/resolveView.ts'

/** A missing or invalid Firebase configuration must not blank the page: the user simply stays signed out. */
const subscribeSafely: SubscribeToAuth = (listener) => {
  try {
    return subscribeToAuth(listener)
  } catch {
    listener(null)
    return () => undefined
  }
}

function subscribeToHash(listener: () => void): () => void {
  window.addEventListener('hashchange', listener)
  return () => {
    window.removeEventListener('hashchange', listener)
  }
}

function readHash(): string {
  return window.location.hash
}

/** Without a valid public configuration the feed still works with same-origin API paths and no realtime. */
function readConfigOrDefaults(): Pick<PublicConfig, 'apiBaseUrl' | 'pusher'> {
  try {
    return readEnv()
  } catch {
    return { apiBaseUrl: '', pusher: undefined }
  }
}

async function submitAuth(submission: AuthSubmission): Promise<void> {
  if (submission.mode === 'register') {
    await registerWithEmail(submission.values)
  } else {
    await signInWithEmail(submission.values)
  }
}

export function App() {
  const { user, ready } = useAuthUser(subscribeSafely)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [config] = useState(readConfigOrDefaults)
  const view = resolveView(useSyncExternalStore(subscribeToHash, readHash))

  async function handleSubmit(submission: AuthSubmission): Promise<void> {
    await submitAuth(submission)
    setDialogOpen(false)
  }

  function handleSignOut() {
    void signOutUser().catch(() => undefined)
  }

  return (
    <>
      <SiteHeader
        user={user}
        ready={ready}
        onSignInClick={() => setDialogOpen(true)}
        onSignOutClick={handleSignOut}
        view={view}
      />
      <main>
        {view === 'streak' ? (
          <>
            <h1>Man Dan FC Streak Tracker</h1>
            <StreakPage apiBaseUrl={config.apiBaseUrl} pusherConfig={config.pusher} />
          </>
        ) : (
          <>
            <h1>Lab 6 Evidence Feed</h1>
            <FeedPage signedIn={user !== null} apiBaseUrl={config.apiBaseUrl} pusherConfig={config.pusher} />
          </>
        )}
      </main>
      <AuthDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSubmit={handleSubmit} />
    </>
  )
}
