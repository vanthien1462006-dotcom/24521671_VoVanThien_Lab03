import Pusher from 'pusher-js'
import { SAMPLE_FAN_REACTIONS, SAMPLE_SEASON_LABEL, SAMPLE_STANDINGS, SAMPLE_TEAM } from '../data/sampleSeason.ts'
import { useMatchday } from '../hooks/useMatchday.ts'
import type { PusherConfig, PusherFactory } from '../hooks/usePusherDelta.ts'
import { fetchMatches } from '../lib/api.ts'
import { computeLosingStreak } from '../lib/losingStreak.ts'
import type { MatchResult } from '../types/streak.ts'
import { StandingsDelta } from './StandingsDelta.tsx'
import { StoriesStrip } from './StoriesStrip.tsx'
import { StreakCounter } from './StreakCounter.tsx'
import styles from './FeedPage.module.css'

export interface StreakPageProps {
  apiBaseUrl: string
  pusherConfig: PusherConfig | undefined
}

const createPusher: PusherFactory = (key, options) => new Pusher(key, options)

const RESULT_WORDS: Record<MatchResult['result'], string> = { W: 'Won', D: 'Drew', L: 'Lost' }

function describeMatch(match: MatchResult): string {
  const preposition = match.result === 'D' ? 'with' : match.result === 'W' ? 'against' : 'to'
  return `Matchday ${match.matchday}: ${RESULT_WORDS[match.result]} ${match.goalsFor}–${match.goalsAgainst} ${preposition} ${match.opponent}`
}

/** The Man Dan FC streak dashboard. Standings and fan reactions are always sample data. */
export function StreakPage({ apiBaseUrl, pusherConfig }: StreakPageProps) {
  const { matches, source, notice } = useMatchday({
    load: (signal) => fetchMatches({ signal, baseUrl: apiBaseUrl }),
    pusherConfig,
    createPusher,
  })

  return (
    <section className={styles.page} aria-label="Streak tracker">
      <p className={styles.label}>{SAMPLE_SEASON_LABEL} Standings and fan reactions are always sample data.</p>
      {source === 'loading' ? <output className={styles.notice}>Loading matches…</output> : null}
      {notice ? <output className={styles.notice}>{notice}</output> : null}
      {source === 'loading' ? null : (
        <>
          <StreakCounter team={SAMPLE_TEAM} streak={computeLosingStreak(matches)} />
          <StandingsDelta team={SAMPLE_TEAM} previous={SAMPLE_STANDINGS.previous} current={SAMPLE_STANDINGS.current} />
          <section aria-label="Recent results">
            <h2>Recent results</h2>
            {matches.length === 0 ? (
              <p>No matches recorded yet.</p>
            ) : (
              <ol>
                {matches.map((match) => (
                  <li key={match._id}>{describeMatch(match)}</li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
      <StoriesStrip stories={SAMPLE_FAN_REACTIONS} heading="Fan reactions" />
    </section>
  )
}
