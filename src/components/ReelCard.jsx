import { useEffect, useRef, useState } from 'react'
import styles from './ReelCard.module.css'

export function ReelCard({ reel, onEndorse }) {
  const cardRef = useRef(null)
  const videoRef = useRef(null)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [endorsing, setEndorsing] = useState(false)

  useEffect(() => {
    const card = cardRef.current
    const video = videoRef.current
    if (!card || !video || typeof IntersectionObserver === 'undefined') return undefined

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        video.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
      } else {
        video.pause()
        setPlaying(false)
      }
    }, { threshold: 0.75 })

    observer.observe(card)
    return () => {
      observer.disconnect()
      video.pause()
    }
  }, [])

  async function togglePlayback() {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      try {
        await video.play()
        setPlaying(true)
      } catch {
        setPlaying(false)
      }
    } else {
      video.pause()
      setPlaying(false)
    }
  }

  async function handleEndorse() {
    setEndorsing(true)
    try {
      await onEndorse(reel._id)
    } finally {
      setEndorsing(false)
    }
  }

  return (
    <article ref={cardRef} className={styles.card} aria-label={`Reel: ${reel.title}`}>
      <video
        ref={videoRef}
        className={styles.video}
        src={reel.videoUrl}
        poster={reel.posterUrl || undefined}
        muted={muted}
        playsInline
        loop
        preload="metadata"
        aria-label={reel.title}
      />
      <div className={styles.overlay}>
        <h2>{reel.title}</h2>
        {reel.telemetry?.summary && <p>{reel.telemetry.summary}</p>}
        <div className={styles.controls}>
          <button type="button" onClick={togglePlayback} aria-label={playing ? 'Pause reel' : 'Play reel'}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={() => setMuted((value) => !value)} aria-pressed={!muted}>
            {muted ? 'Unmute' : 'Mute'}
          </button>
          <button type="button" onClick={handleEndorse} disabled={endorsing}>
            {endorsing ? 'Sending…' : `Endorse (${reel.endorsements ?? 0})`}
          </button>
        </div>
      </div>
    </article>
  )
}
