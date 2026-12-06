import { useAppDispatch, useAppState } from '../context/AppContext.js'
import { endorseReel } from '../api/reels.js'
import { useFirebaseUser } from '../hooks/useFirebaseUser.js'
import { filterReels, listReelFilterOptions } from './reelSelectors.js'
import { ReelCard } from './ReelCard.jsx'
import { ReelFilterBar } from './ReelFilterBar.jsx'
import styles from './ReelsFeed.module.css'

/**
 * Vertical reels feed. Reels, their source and the two filter inputs live in the app reducer and are
 * loaded once by `useReelsLoader`; the visible list is derived here during render. Endorsing needs a
 * signed-in Firebase user because the server fingerprints the voter.
 * @param {{ notice?: string }} props
 */
export function ReelsFeed({ notice = '' }) {
  const { reels, reelsSource, reelPlayer, reelStage } = useAppState()
  const dispatch = useAppDispatch()
  const { user, ready, error: authError, signIn, configured } = useFirebaseUser()

  const isDemo = reelsSource === 'demo'
  const visibleReels = filterReels(reels, { player: reelPlayer, stage: reelStage })
  const options = listReelFilterOptions(reels)

  async function handleEndorse(id, signal) {
    const idToken = await user.getIdToken()
    const result = await endorseReel({ id, idToken, signal })
    if (!result.alreadyEndorsed) {
      dispatch({
        type: 'SET_REELS',
        reels: reels.map((reel) => (reel._id === id ? result.reel : reel)),
        source: reelsSource,
      })
    }
    return { alreadyEndorsed: result.alreadyEndorsed }
  }

  if (reels.length === 0) {
    return <p className={styles.message} role="status">Loading Reels…</p>
  }

  return (
    <>
      {notice && <p className={styles.demoNotice} role="note">{notice}</p>}
      <ReelFilterBar
        options={options}
        player={reelPlayer}
        stage={reelStage}
        visibleCount={visibleReels.length}
        totalCount={reels.length}
      />
      {!isDemo && !user && (
        <p className={styles.signIn} role="note">
          Sign in to endorse a reel.{' '}
          <button type="button" onClick={signIn} disabled={!configured || !ready}>
            {configured ? 'Sign in with Google' : 'Firebase setup required'}
          </button>
        </p>
      )}
      {authError && <p role="alert">{authError}</p>}
      {visibleReels.length === 0 ? (
        <p className={styles.message} role="status">No reels match these filters.</p>
      ) : (
        <section className={styles.feed} aria-label={isDemo ? 'Sample Reels feed' : 'Reels feed'}>
          {visibleReels.map((reel) => (
            <ReelCard key={reel._id} reel={reel} onEndorse={handleEndorse} isDemo={isDemo} canEndorse={Boolean(user)} />
          ))}
        </section>
      )}
    </>
  )
}
