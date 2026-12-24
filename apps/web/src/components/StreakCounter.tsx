import { useId } from 'react'
import styles from './StreakCounter.module.css'

export interface StreakCounterProps {
  team: string
  streak: number
}

export function streakText(streak: number): string {
  if (streak === 0) {
    return 'No losing streak: the last match was not a loss.'
  }
  return streak === 1 ? '1 loss in a row' : `${streak} losses in a row`
}

/** The current losing streak, announced politely to screen readers whenever it changes. */
export function StreakCounter({ team, streak }: StreakCounterProps) {
  const headingId = useId()
  return (
    <section className={styles.counter} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        {team} losing streak
      </h2>
      <output className={styles.value} aria-live="polite" data-streak={streak}>
        {streakText(streak)}
      </output>
    </section>
  )
}
