import { useId } from 'react'
import type { ClientRequestId, PendingEntry } from '../types/offlineQueue.ts'
import type { Post } from '../types/post.ts'
import { EvidencePostCard } from './EvidencePostCard.tsx'
import { PendingPostCard } from './PendingPostCard.tsx'
import styles from './PostStream.module.css'

/** A pending entry with what its card shows about the author. */
export interface PendingCardView {
  entry: PendingEntry
  username: string
  /** ISO time of the submit. */
  createdAt: string
}

export interface PostStreamProps {
  posts: readonly Post[]
  /** Posts the server has not confirmed yet, shown first. */
  pending?: readonly PendingCardView[]
  /** Ids of the posts that carry the moderator badge. */
  verifiedIds?: ReadonlySet<string>
  /** Upload progress (0 to 1) shown on sending cards. */
  pendingProgress?: number
  /** The signed-in user is a moderator. */
  canModerate?: boolean
  onModerate?: (postId: string, verified: boolean) => void
  onRetry?: (clientRequestId: ClientRequestId) => void
  onDiscard?: (clientRequestId: ClientRequestId) => void
}

function ignore(): void {}

export function PostStream({
  posts,
  pending = [],
  verifiedIds,
  pendingProgress,
  canModerate = false,
  onModerate,
  onRetry = ignore,
  onDiscard = ignore,
}: PostStreamProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Evidence feed
      </h2>
      {posts.length === 0 && pending.length === 0 ? (
        <output className={styles.empty}>No posts yet.</output>
      ) : (
        <ul className={styles.list}>
          {pending.map((view) => (
            <li key={`pending-${view.entry.clientRequestId}`}>
              <PendingPostCard
                entry={view.entry}
                username={view.username}
                createdAt={view.createdAt}
                onRetry={onRetry}
                onDiscard={onDiscard}
                {...(pendingProgress === undefined || view.entry.status !== 'sending' ? {} : { progress: pendingProgress })}
              />
            </li>
          ))}
          {posts.map((post) => (
            <li key={post._id}>
              <EvidencePostCard
                post={post}
                moderatorVerified={verifiedIds?.has(post._id) ?? false}
                canModerate={canModerate}
                {...(onModerate ? { onModerate } : {})}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
