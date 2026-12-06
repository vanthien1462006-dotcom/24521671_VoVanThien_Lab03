import { useEffect, useRef, useState } from 'react'
import { RecoilTelemetryHud } from './RecoilTelemetryHud.jsx'
import styles from './ReelCard.module.css'

/**
 * One full-height reel. Endorsing needs a signed-in user (`canEndorse`); a 409 from the server means the
 * user already endorsed, which is shown as a status and keeps the button pressed.
 * @param {{
 *   reel: import('./recoilTelemetry.contract.js').TelemetryReel,
 *   onEndorse: (id: string, signal: AbortSignal) => Promise<{ alreadyEndorsed: boolean }>,
 *   isDemo?: boolean,
 *   canEndorse?: boolean,
 * }} props
 */
export function ReelCard({ reel, onEndorse, isDemo = false, canEndorse = false }) {
  const cardRef = useRef(null)
  const videoRef = useRef(null)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)
  const requestRef = useRef(null)
  const [endorsing, setEndorsing] = useState(false)
  const [endorsed, setEndorsed] = useState(false)
  const [endorsementError, setEndorsementError] = useState('')
  const [endorsementStatus, setEndorsementStatus] = useState('')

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

  useEffect(() => {
    const pending = requestRef
    return () => pending.current?.abort()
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
    if (endorsing || endorsed || !canEndorse) return
    const controller = new AbortController()
    requestRef.current = controller
    setEndorsing(true)
    setEndorsementError('')
    setEndorsementStatus('')
    try {
      const result = await onEndorse(reel._id, controller.signal)
      setEndorsed(true)
      setEndorsementStatus(result.alreadyEndorsed ? 'You already endorsed this reel.' : 'Thanks, your endorsement was saved.')
    } catch (reason) {
      if (reason?.name === 'AbortError') return
      setEndorsementError('Endorsement could not be saved. Please try again.')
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
      <section className={styles.overlay}>
        <h2>{reel.title}</h2>
        <RecoilTelemetryHud telemetry={reel.telemetry} />
        {reel.telemetry?.summary && <p className={styles.ticker}>{reel.telemetry.summary}</p>}
        <menu className={styles.controls} aria-label="Reel controls">
          <li>
            <button type="button" onClick={togglePlayback} aria-label={playing ? 'Pause reel' : 'Play reel'}>
              {playing ? 'Pause' : 'Play'}
            </button>
          </li>
          <li>
            <button type="button" onClick={() => setMuted((value) => !value)} aria-pressed={!muted}>
              {muted ? 'Unmute' : 'Mute'}
            </button>
          </li>
          <li>
            {isDemo ? (
              <button type="button" disabled>Demo only — endorsement unavailable</button>
            ) : (
              <button
                type="button"
                onClick={handleEndorse}
                aria-pressed={endorsed}
                aria-disabled={endorsing || !canEndorse}
              >
                {endorsing ? 'Sending…' : `${endorsed ? 'Endorsed' : 'Endorse'} (${reel.endorsements ?? 0})`}
              </button>
            )}
          </li>
        </menu>
        {endorsementStatus && <p role="status">{endorsementStatus}</p>}
        {endorsementError && <p role="alert">{endorsementError}</p>}
      </section>
    </article>
  )
}
