import { useId, useState } from 'react'
import type { Post } from '../types/post.ts'
import styles from './EvidencePostCard.module.css'

export interface PostProps {
  post: Post
  /** Shows the moderator badge. There is no moderator role yet, so only sample posts set it. */
  moderatorVerified?: boolean
  /** The post is not confirmed yet: the card is busy and shows the upload instead of the actions. */
  pending?: boolean
  /** Upload progress from 0 to 1 while pending. Undefined shows an indeterminate bar. */
  progress?: number
}

interface ToggleButtonProps {
  label: string
  username: string
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
})

function ToggleButton({ label, username }: ToggleButtonProps) {
  const [pressed, setPressed] = useState(false)

  return (
    <button
      type="button"
      className={styles.action}
      aria-pressed={pressed}
      aria-label={`${label} post by ${username}`}
      onClick={() => setPressed((current) => !current)}
    >
      {label}
    </button>
  )
}

export function EvidencePostCard({ post, moderatorVerified = false, pending = false, progress }: PostProps) {
  const headingId = useId()

  return (
    <article className={styles.card} aria-labelledby={headingId} aria-busy={pending ? true : undefined}>
      <header className={styles.header}>
        <h3 id={headingId} className={styles.title}>
          {post.username}
        </h3>
        <time className={styles.time} dateTime={post.createdAt}>
          {dateFormat.format(new Date(post.createdAt))} UTC
        </time>
      </header>
      {moderatorVerified ? <p className={styles.badge}>Moderator verified (sample)</p> : null}
      <img
        className={styles.image}
        src={post.mediaUrl}
        alt={`Image attached by ${post.username}`}
        width={640}
        height={360}
        loading="lazy"
      />
      <p className={styles.caption}>{post.caption}</p>
      {pending ? (
        <footer className={styles.pending}>
          <progress
            className={styles.progress}
            max={1}
            {...(progress === undefined ? {} : { value: progress })}
            aria-label="Upload progress"
          />
          <span>Posting… not visible to others yet.</span>
        </footer>
      ) : (
        <footer className={styles.actions}>
          <ToggleButton label="Like" username={post.username} />
          <ToggleButton label="Verify" username={post.username} />
          <ToggleButton label="Share" username={post.username} />
        </footer>
      )}
    </article>
  )
}
