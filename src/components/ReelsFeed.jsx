import { useEffect, useState } from 'react'
import { endorseReel, fetchReels } from '../api/reels.js'
import { ReelCard } from './ReelCard.jsx'
import styles from './ReelsFeed.module.css'

export function ReelsFeed() {
  const [reels, setReels] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchReels({ signal: controller.signal })
      .then((items) => setReels(items))
      .catch((reason) => {
        if (reason.name !== 'AbortError') setError(reason.message)
      })
    return () => controller.abort()
  }, [])

  async function handleEndorse(id) {
    const updated = await endorseReel(id)
    setReels((current) => current.map((reel) => reel._id === id ? updated : reel))
  }

  if (error) return <p role="alert" className={styles.message}>{error}</p>
  if (reels.length === 0) {
    return <p className={styles.message}>No reels are configured yet. Add a reel through the API to populate this feed.</p>
  }

  return (
    <section className={styles.feed} aria-label="Reels feed">
      {reels.map((reel) => <ReelCard key={reel._id} reel={reel} onEndorse={handleEndorse} />)}
    </section>
  )
}
