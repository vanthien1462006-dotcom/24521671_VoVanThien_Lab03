import type { MatchResult } from '../types/streak.ts'

/**
 * Consecutive losses counted from the most recent matchday (decision D11). A win or a
 * draw ends the streak; an empty list gives 0. The input is never changed.
 */
export function computeLosingStreak(matches: readonly MatchResult[]): number {
  const newestFirst = [...matches].sort((a, b) => b.matchday - a.matchday)
  let streak = 0
  for (const match of newestFirst) {
    if (match.result !== 'L') {
      break
    }
    streak += 1
  }
  return streak
}
