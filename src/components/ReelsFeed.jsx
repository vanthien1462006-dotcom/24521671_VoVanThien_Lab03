import { useEffect, useState } from 'react'
import { endorseReel, fetchReels } from '../api/reels.js'
import { demoReels } from '../data/demoReels.js'
import { ReelCard } from './ReelCard.jsx'
import styles from './ReelsFeed.module.css'

export function ReelsFeed() {
  const [reels, setReels] = useState([])
  const [isDemo, setIsDemo] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchReels({ signal: controller.signal })
      .then((items) => {
        if (items.length > 0) {
          setReels(items)
          setIsDemo(false)
          setNotice('')
        } else {
          setReels(demoReels)
          setIsDemo(true)
          setNotice('Showing two local sample Reels. They are interface demos, not verified match footage or telemetry.')
        }
      })
      .catch((reason) => {
        if (reason.name !== 'AbortError') {
          setReels(demoReels)
          setIsDemo(true)
          setNotice('Reels API is unavailable. Showing two local sample Reels for interface and playback checks only.')
        }
      })
    return () => controller.abort()
  }, [])

  async function handleEndorse(id) {
    const updated = await endorseReel(id)
    setReels((current) => current.map((reel) => reel._id === id ? updated : reel))
  }

  if (reels.length === 0) {
    return <p className={styles.message} role="status">Loading Reels…</p>
  }

  return (
    <>
      {notice && <p className={styles.demoNotice} role="note">{notice}</p>}
      <section className={styles.feed} aria-label={isDemo ? 'Sample Reels feed' : 'Reels feed'}>
        {reels.map((reel) => <ReelCard key={reel._id} reel={reel} onEndorse={handleEndorse} isDemo={isDemo} />)}
      </section>
    </>
  )
}
