import { useId } from 'react'
import type { FeedPost } from '../types/feedActions.ts'
import { EvidencePostCard } from './EvidencePostCard.tsx'
import styles from './PostStream.module.css'

export interface PostStreamProps {
  posts: ReadonlyArray<FeedPost>
  /** Ids of the posts that carry the moderator badge. */
  verifiedIds?: ReadonlySet<string>
  /** Upload progress (0 to 1) shown on pending cards. Only one post uploads at a time. */
  pendingProgress?: number
}

function isPending(post: FeedPost): boolean {
  return 'pending' in post && post.pending
}

export function PostStream({ posts, verifiedIds, pendingProgress }: PostStreamProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Evidence feed
      </h2>
      {posts.length === 0 ? (
        <output className={styles.empty}>No posts yet.</output>
      ) : (
        <ul className={styles.list}>
          {posts.map((post) => (
            <li key={post._id}>
              <EvidencePostCard
                post={post}
                moderatorVerified={verifiedIds?.has(post._id) ?? false}
                pending={isPending(post)}
                {...(isPending(post) && pendingProgress !== undefined ? { progress: pendingProgress } : {})}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
