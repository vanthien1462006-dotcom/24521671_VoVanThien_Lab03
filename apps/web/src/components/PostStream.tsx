import { useId } from 'react'
import type { Post } from '../types/post.ts'
import { EvidencePostCard } from './EvidencePostCard.tsx'
import styles from './PostStream.module.css'

export interface PostStreamProps {
  posts: readonly Post[]
  /** Ids of the posts that carry the moderator badge. */
  verifiedIds?: ReadonlySet<string>
}

export function PostStream({ posts, verifiedIds }: PostStreamProps) {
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
              <EvidencePostCard post={post} moderatorVerified={verifiedIds?.has(post._id) ?? false} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
