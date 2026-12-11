import { useId } from 'react'
import type { Story } from '../data/sampleFeed.ts'
import styles from './StoriesStrip.module.css'

export interface StoryProps {
  story: Story
}

export interface StoriesStripProps {
  stories: readonly Story[]
}

function StoryItem({ story }: StoryProps) {
  return (
    <li className={styles.item}>
      <figure className={styles.story}>
        <img className={styles.image} src={story.mediaUrl} alt={story.title} width={96} height={96} loading="lazy" />
        <figcaption className={styles.caption}>{story.title}</figcaption>
      </figure>
    </li>
  )
}

export function StoriesStrip({ stories }: StoriesStripProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Stories
      </h2>
      <ul className={styles.list}>
        {stories.map((story) => (
          <StoryItem key={story.id} story={story} />
        ))}
      </ul>
    </section>
  )
}
