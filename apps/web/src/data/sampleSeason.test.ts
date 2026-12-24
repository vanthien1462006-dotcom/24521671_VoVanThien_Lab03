import { describe, expect, it } from 'vitest'
import { computeLosingStreak } from '../lib/losingStreak.ts'
import { getBottomStatus, positionDelta } from '../lib/standings.ts'
import { MatchResultSchema, StandingsSnapshotSchema } from '../types/streak.ts'
import {
  SAMPLE_FAN_REACTIONS,
  SAMPLE_MATCHES,
  SAMPLE_SEASON_LABEL,
  SAMPLE_STANDINGS,
  SAMPLE_TEAM,
} from './sampleSeason.ts'

describe('sample season', () => {
  it('exports the sample label', () => {
    expect(SAMPLE_SEASON_LABEL).toBe('Sample data, not real match results.')
  })

  it('has matches that each pass the schema, with unique matchdays', () => {
    for (const match of SAMPLE_MATCHES) {
      expect(MatchResultSchema.safeParse(match).success, match._id).toBe(true)
    }
    expect(new Set(SAMPLE_MATCHES.map((match) => match.matchday)).size).toBe(SAMPLE_MATCHES.length)
  })

  it('has two standings snapshots that pass the schema and include the team', () => {
    for (const snapshot of [SAMPLE_STANDINGS.previous, SAMPLE_STANDINGS.current]) {
      expect(StandingsSnapshotSchema.safeParse(snapshot).success).toBe(true)
      expect(snapshot.rows.some((row) => row.team === SAMPLE_TEAM)).toBe(true)
    }
    expect(SAMPLE_STANDINGS.current.matchday).toBe(SAMPLE_STANDINGS.previous.matchday + 1)
  })

  it('tells one consistent story: a three-match losing run and a drop to second from bottom', () => {
    expect(computeLosingStreak(SAMPLE_MATCHES)).toBe(3)
    expect(getBottomStatus(SAMPLE_STANDINGS.current, SAMPLE_TEAM).isSecondFromBottom).toBe(true)
    expect(positionDelta(SAMPLE_STANDINGS.previous, SAMPLE_STANDINGS.current, SAMPLE_TEAM)).toBe(-1)
    const latest = Math.max(...SAMPLE_MATCHES.map((match) => match.matchday))
    expect(SAMPLE_STANDINGS.current.matchday).toBe(latest)
  })

  it('uses generic opponent names marked as samples', () => {
    for (const match of SAMPLE_MATCHES) {
      expect(match.opponent).toMatch(/\(sample\)$/)
    }
  })

  it('has fan reactions labelled as samples with unique ids', () => {
    expect(SAMPLE_FAN_REACTIONS.length).toBeGreaterThan(0)
    expect(new Set(SAMPLE_FAN_REACTIONS.map((reaction) => reaction.id)).size).toBe(SAMPLE_FAN_REACTIONS.length)
    for (const reaction of SAMPLE_FAN_REACTIONS) {
      expect(reaction.title).toMatch(/sample/i)
      expect(reaction.mediaUrl.startsWith('data:image/svg+xml')).toBe(true)
    }
  })

  it('is frozen', () => {
    expect(Object.isFrozen(SAMPLE_MATCHES)).toBe(true)
    expect(SAMPLE_MATCHES.every((match) => Object.isFrozen(match))).toBe(true)
    expect(Object.isFrozen(SAMPLE_STANDINGS.current.rows)).toBe(true)
    expect(Object.isFrozen(SAMPLE_FAN_REACTIONS)).toBe(true)
  })
})
