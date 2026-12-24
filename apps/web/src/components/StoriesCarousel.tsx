import { useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import type { Story } from '../data/sampleFeed.ts'
import styles from './StoriesCarousel.module.css'

export interface StoriesCarouselProps {
  stories: readonly Story[]
}

interface StorySlideProps {
  story: Story
}

function StorySlide({ story }: StorySlideProps) {
  return (
    <li className={styles.item}>
      <figure className={styles.story}>
        <img className={styles.image} src={story.mediaUrl} alt={story.title} width={96} height={96} loading="lazy" />
        <figcaption className={styles.caption}>{story.title}</figcaption>
      </figure>
    </li>
  )
}

function prefersMotion(): boolean {
  // Without matchMedia (or when the user asks for reduced motion) the scroll jumps.
  return window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ?? false
}

/** One story's width plus the gap between stories, so a step lands on the next snap point. */
function storyStep(list: HTMLUListElement): number {
  const first = list.firstElementChild
  if (!(first instanceof HTMLElement)) {
    return 0
  }
  const gap = Number.parseFloat(window.getComputedStyle(list).columnGap)
  return first.getBoundingClientRect().width + (Number.isFinite(gap) ? gap : 0)
}

/**
 * A horizontal stories carousel. The list scrolls with snap points; the previous
 * and next buttons and the Left and Right arrow keys move it by one story.
 */
export function StoriesCarousel({ stories }: StoriesCarouselProps) {
  const headingId = useId()
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)

  function scrollByStory(direction: 1 | -1) {
    const list = listRef.current
    if (!list) {
      return
    }
    list.scrollBy({ left: direction * storyStep(list), behavior: prefersMotion() ? 'smooth' : 'auto' })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      scrollByStory(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      scrollByStory(-1)
    }
  }

  return (
    <section className={styles.carousel} aria-roledescription="carousel" aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Stories
      </h2>
      <p className={styles.controls}>
        <button type="button" className={styles.control} aria-controls={listId} onClick={() => scrollByStory(-1)}>
          Previous story
        </button>
        <button type="button" className={styles.control} aria-controls={listId} onClick={() => scrollByStory(1)}>
          Next story
        </button>
      </p>
      {/* Focusable so keyboard users can scroll it; the arrow keys move one story. */}
      <ul id={listId} ref={listRef} className={styles.list} tabIndex={0} aria-labelledby={headingId} onKeyDown={handleKeyDown}>
        {stories.map((story) => (
          <StorySlide key={story.id} story={story} />
        ))}
      </ul>
    </section>
  )
}
