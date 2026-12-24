import { describe, expect, it } from 'vitest'
import { MatchResultSchema, StandingRowSchema, StandingsSnapshotSchema } from './streak.ts'

const match = {
  _id: 'm1',
  matchday: 1,
  opponent: 'Riverside Rovers (sample)',
  result: 'L',
  goalsFor: 0,
  goalsAgainst: 2,
  playedAt: '2026-08-15T14:00:00.000Z',
} as const

describe('MatchResultSchema', () => {
  it('accepts a match whose result agrees with the score', () => {
    expect(MatchResultSchema.parse(match)).toEqual(match)
    expect(MatchResultSchema.parse({ ...match, result: 'W', goalsFor: 3, goalsAgainst: 1 }).result).toBe('W')
    expect(MatchResultSchema.parse({ ...match, result: 'D', goalsFor: 1, goalsAgainst: 1 }).result).toBe('D')
  })

  it('rejects a result that contradicts the score', () => {
    for (const bad of [
      { result: 'W', goalsFor: 1, goalsAgainst: 1 },
      { result: 'W', goalsFor: 0, goalsAgainst: 2 },
      { result: 'D', goalsFor: 2, goalsAgainst: 1 },
      { result: 'L', goalsFor: 2, goalsAgainst: 2 },
      { result: 'L', goalsFor: 3, goalsAgainst: 0 },
    ]) {
      expect(MatchResultSchema.safeParse({ ...match, ...bad }).success, JSON.stringify(bad)).toBe(false)
    }
  })

  it('checks matchday, opponent length, goals, result letter and date', () => {
    for (const bad of [
      { matchday: 0 },
      { matchday: 1.5 },
      { opponent: '' },
      { opponent: 'x'.repeat(61) },
      { goalsFor: -1, result: 'L', goalsAgainst: 0 },
      { goalsAgainst: 0.5 },
      { result: 'X' },
      { playedAt: '15/08/2026' },
      { _id: 42 },
    ]) {
      expect(MatchResultSchema.safeParse({ ...match, ...bad }).success, JSON.stringify(bad)).toBe(false)
    }
    expect(MatchResultSchema.parse({ ...match, opponent: 'x'.repeat(60) }).opponent).toHaveLength(60)
  })
})

describe('StandingRowSchema and StandingsSnapshotSchema', () => {
  const rows = [
    { team: 'Northgate (sample)', played: 10, points: 22, position: 1 },
    { team: 'Man Dan FC (sample)', played: 10, points: 6, position: 2 },
    { team: 'Lakeside (sample)', played: 10, points: 6, position: 3 },
  ]

  it('accepts rows with integers and a position of at least 1', () => {
    expect(StandingRowSchema.parse(rows[0])).toEqual(rows[0])
    expect(StandingRowSchema.safeParse({ ...rows[0], position: 0 }).success).toBe(false)
    expect(StandingRowSchema.safeParse({ ...rows[0], points: 1.5 }).success).toBe(false)
  })

  it('accepts a snapshot with unique positions, including ties on points', () => {
    expect(StandingsSnapshotSchema.parse({ matchday: 10, rows })).toEqual({ matchday: 10, rows })
  })

  it('rejects duplicate positions', () => {
    const duplicate = [rows[0], { ...rows[1], position: 1 }, rows[2]]
    expect(StandingsSnapshotSchema.safeParse({ matchday: 10, rows: duplicate }).success).toBe(false)
  })

  it('rejects a fractional matchday', () => {
    expect(StandingsSnapshotSchema.safeParse({ matchday: 1.5, rows }).success).toBe(false)
  })
})
