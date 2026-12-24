import { useEffect, useId, useState } from 'react'
import { useRafBatchedText } from '../hooks/useRafBatchedText.ts'
import type { FrameScheduler } from '../hooks/useRafBatchedText.ts'
import { SAMPLE_AI_LABEL, createSampleTokenStream } from '../lib/sampleTokenStream.ts'
import type { StreamTimer } from '../lib/sampleTokenStream.ts'
import styles from './AiSummaryPanel.module.css'

const STOPPED_MESSAGE = 'Sample summary stopped.'

const windowTimer: StreamTimer = {
  setInterval: (callback, ms) => window.setInterval(callback, ms),
  clearInterval: (id) => window.clearInterval(id),
}

export interface AiSummaryPanelProps {
  /** Injected in tests; the browser timer otherwise. */
  timer?: StreamTimer
  frames?: FrameScheduler
}

/**
 * A labelled sample stream (Bonus 4, INP). Tokens are batched per animation frame; the visible text
 * is `aria-busy` while it grows, and the status region announces only the final text or the stop.
 */
export function AiSummaryPanel({ timer = windowTimer, frames }: AiSummaryPanelProps) {
  const headingId = useId()
  const [stream] = useState(() => createSampleTokenStream({ timer }))
  const { text, append, reset } = useRafBatchedText(frames)
  const [streaming, setStreaming] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => () => stream.stop(), [stream])

  function start() {
    // aria-disabled, not disabled: the pressed button keeps focus while the stream runs.
    if (streaming) {
      return
    }
    reset()
    setAnnouncement('')
    setStreaming(true)
    stream.start({
      onToken: append,
      onDone: (full) => {
        setStreaming(false)
        setAnnouncement(full)
      },
    })
  }

  function stop() {
    if (!streaming) {
      return
    }
    stream.stop()
    setStreaming(false)
    setAnnouncement(STOPPED_MESSAGE)
  }

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        AI summary
      </h2>
      <p className={styles.label}>{SAMPLE_AI_LABEL}</p>
      <p className={styles.controls}>
        <button type="button" aria-disabled={streaming} onClick={start}>
          Start sample summary
        </button>
        <button type="button" aria-disabled={!streaming} onClick={stop}>
          Stop
        </button>
      </p>
      <p className={styles.text} aria-busy={streaming} data-testid="ai-summary-text">
        {text}
      </p>
      <p className={styles.visuallyHidden} role="status">
        {announcement}
      </p>
    </section>
  )
}
