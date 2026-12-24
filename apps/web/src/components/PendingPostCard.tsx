import { useId } from 'react'
import type { ClientRequestId, PendingEntry, SubmitStep } from '../types/offlineQueue.ts'
import styles from './PendingPostCard.module.css'

export interface PendingPostCardProps {
  entry: PendingEntry
  username: string
  /** ISO time of the submit. */
  createdAt: string
  /** Upload progress from 0 to 1 while sending. Undefined shows an indeterminate bar. */
  progress?: number
  onRetry: (clientRequestId: ClientRequestId) => void
  onDiscard: (clientRequestId: ClientRequestId) => void
}

const STEP_TEXT: Record<SubmitStep, string> = {
  sign: 'signing the upload',
  upload: 'the image upload',
  create: 'saving the post',
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

function failureText(step: SubmitStep | undefined): string {
  return step === undefined
    ? 'The post could not be posted. Nothing is visible to others.'
    : `Posting stopped at ${STEP_TEXT[step]}. Nothing is visible to others yet.`
}

/** A post the server has not confirmed: sending, failed (Retry or Discard) or queued offline. */
export function PendingPostCard({ entry, username, createdAt, progress, onRetry, onDiscard }: PendingPostCardProps) {
  const headingId = useId()
  const sending = entry.status === 'sending'

  return (
    <article
      className={styles.card}
      data-status={entry.status}
      aria-labelledby={headingId}
      aria-busy={sending ? true : undefined}
    >
      <header className={styles.header}>
        <h3 id={headingId} className={styles.title}>
          {username}
        </h3>
        <time className={styles.time} dateTime={createdAt}>
          {dateFormat.format(new Date(createdAt))} UTC
        </time>
      </header>
      {entry.status === 'queued' ? <p className={styles.badge}>Pending sync</p> : null}
      <img
        className={styles.image}
        src={entry.previewUrl}
        alt={`Image attached by ${username}`}
        width={640}
        height={360}
      />
      <p className={styles.caption}>{entry.caption}</p>
      {sending ? (
        <footer className={styles.status}>
          <progress
            className={styles.progress}
            max={1}
            {...(progress === undefined ? {} : { value: progress })}
            aria-label="Upload progress"
          />
          <span>Posting… not visible to others yet.</span>
        </footer>
      ) : (
        <footer className={styles.status}>
          {entry.status === 'failed' ? (
            <p className={styles.error} role="alert">
              {failureText(entry.failedStep)}
            </p>
          ) : (
            <p className={styles.note}>Saved on this device. It will be sent when you are back online.</p>
          )}
          <p className={styles.actions}>
            {entry.status === 'failed' ? (
              <button type="button" aria-label="Retry post" onClick={() => onRetry(entry.clientRequestId)}>
                Retry
              </button>
            ) : null}
            <button type="button" aria-label="Discard post" onClick={() => onDiscard(entry.clientRequestId)}>
              Discard
            </button>
          </p>
        </footer>
      )}
    </article>
  )
}
