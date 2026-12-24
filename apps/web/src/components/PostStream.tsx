import { useId } from 'react'
import type { PendingEntry } from '../types/offlineQueue.ts'
import type { Post } from '../types/post.ts'
import { EvidencePostCard } from './EvidencePostCard.tsx'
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
  /** Upload progress (0 to 1) shown on pending cards. Only one post uploads at a time. */
  pendingProgress?: number
}

function asPost({ entry, username, createdAt }: PendingCardView): Post {
  return {
    _id: `pending-${entry.clientRequestId}`,
    authorUid: '',
    username,
    caption: entry.caption,
    mediaUrl: entry.previewUrl,
    createdAt,
  }
}

export function PostStream({ posts, pending = [], verifiedIds, pendingProgress }: PostStreamProps) {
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
              <EvidencePostCard
                post={asPost(view)}
                pending
                {...(pendingProgress === undefined ? {} : { progress: pendingProgress })}
              />
            </li>
          ))}
          {posts.map((post) => (
            <li key={post._id}>
              <EvidencePostCard post={post} moderatorVerified={verifiedIds?.has(post._id) ?? false} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
