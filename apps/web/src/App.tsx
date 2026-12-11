import { useState } from 'react'
import { AuthDialog } from './components/AuthDialog.tsx'
import type { AuthSubmission } from './components/AuthDialog.tsx'
import { SiteHeader } from './components/SiteHeader.tsx'
import { useAuthUser } from './hooks/useAuthUser.ts'
import type { SubscribeToAuth } from './hooks/useAuthUser.ts'
import { registerWithEmail, signInWithEmail, signOutUser, subscribeToAuth } from './lib/firebase.ts'

/** A missing or invalid Firebase configuration must not blank the page: the user simply stays signed out. */
const subscribeSafely: SubscribeToAuth = (listener) => {
  try {
    return subscribeToAuth(listener)
  } catch {
    listener(null)
    return () => undefined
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
      />
      <main>
        <h1>Lab 6 Evidence Feed</h1>
      </main>
      <AuthDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSubmit={handleSubmit} />
    </>
  )
}
