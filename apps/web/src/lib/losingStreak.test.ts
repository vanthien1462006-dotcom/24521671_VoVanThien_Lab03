import { describe, expect, it } from 'vitest'
import type { MatchResult } from '../types/streak.ts'
import { computeLosingStreak } from './losingStreak.ts'

const SCORES: Record<MatchResult['result'], [number, number]> = { W: [2, 0], D: [1, 1], L: [0, 1] }

function match(matchday: number, result: MatchResult['result']): MatchResult {
  const [goalsFor, goalsAgainst] = SCORES[result]
  return {
    _id: `m${matchday}`,
    matchday,
    opponent: `Opponent ${matchday} (sample)`,
    result,
    goalsFor,
    goalsAgainst,
    playedAt: new Date(Date.UTC(2026, 7, matchday)).toISOString(),
  }
}

/** Matchdays 1..n with the given results, oldest first. */
function season(results: string): MatchResult[] {
  return [...results].map((result, index) => match(index + 1, result as MatchResult['result']))
}

describe('computeLosingStreak', () => {
  it('gives 0 for an empty list', () => {
    expect(computeLosingStreak([])).toBe(0)
  })

  it('gives 1 for a single loss', () => {
    expect(computeLosingStreak(season('L'))).toBe(1)
  })

  it('counts losses from the most recent match back to the last win or draw', () => {
    expect(computeLosingStreak(season('WLLL'))).toBe(3)
    expect(computeLosingStreak(season('LLDLL'))).toBe(2)
  })

  it('gives 0 when the most recent match is a draw or a win', () => {
    expect(computeLosingStreak(season('LLLD'))).toBe(0)
    expect(computeLosingStreak(season('LLLW'))).toBe(0)
  })

  it('counts the whole season when every match is a loss', () => {
    expect(computeLosingStreak(season('LLLLLL'))).toBe(6)
  })

  it('orders by matchday, not by list order, and does not change the input', () => {
    const unsorted = [match(3, 'L'), match(1, 'W'), match(4, 'L'), match(2, 'D')]
    const before = structuredClone(unsorted)
    expect(computeLosingStreak(unsorted)).toBe(2)
    expect(unsorted).toEqual(before)
  })
})
