import { describe, expect, it } from 'vitest'
import type { StandingsSnapshot } from '../types/streak.ts'
import { getBottomStatus, positionDelta } from './standings.ts'

const TEAM = 'Man Dan FC (sample)'

function snapshot(matchday: number, order: string[], points: number[] = order.map((_, index) => 30 - index * 3)): StandingsSnapshot {
  return {
    matchday,
    rows: order.map((team, index) => ({ team, played: matchday, points: points[index] ?? 0, position: index + 1 })),
  }
}

const four = ['North (sample)', 'East (sample)', TEAM, 'West (sample)']

describe('getBottomStatus', () => {
  it('flags second from bottom', () => {
    expect(getBottomStatus(snapshot(10, four), TEAM)).toEqual({ position: 3, fromBottom: 2, isSecondFromBottom: true })
  })

  it('does not flag the bottom team or a team higher up', () => {
    expect(getBottomStatus(snapshot(10, ['North (sample)', 'East (sample)', 'West (sample)', TEAM]), TEAM)).toEqual({
      position: 4,
      fromBottom: 1,
      isSecondFromBottom: false,
    })
    expect(getBottomStatus(snapshot(10, [TEAM, ...four.filter((team) => team !== TEAM)]), TEAM).isSecondFromBottom).toBe(false)
  })

  it('keeps the given positions when teams are level on points', () => {
    const tied = snapshot(10, four, [20, 10, 10, 10])
    expect(getBottomStatus(tied, TEAM)).toEqual({ position: 3, fromBottom: 2, isSecondFromBottom: true })
    expect(getBottomStatus(tied, 'East (sample)').position).toBe(2)
  })

  it('works out fromBottom from the positions, whatever the row order', () => {
    const shuffled = snapshot(10, four)
    shuffled.rows.reverse()
    expect(getBottomStatus(shuffled, TEAM)).toEqual({ position: 3, fromBottom: 2, isSecondFromBottom: true })
  })

  it('throws for an unknown team', () => {
    expect(() => getBottomStatus(snapshot(10, four), 'Nobody (sample)')).toThrow(/Nobody/)
  })
})

describe('positionDelta', () => {
  it('is positive when the team moved up and negative when it dropped', () => {
    const before = snapshot(9, four)
    const up = snapshot(10, ['North (sample)', TEAM, 'East (sample)', 'West (sample)'])
    const down = snapshot(10, ['North (sample)', 'East (sample)', 'West (sample)', TEAM])
    expect(positionDelta(before, up, TEAM)).toBe(1)
    expect(positionDelta(before, down, TEAM)).toBe(-1)
    expect(positionDelta(before, before, TEAM)).toBe(0)
  })

  it('throws when the team is missing from either snapshot', () => {
    const without = snapshot(10, ['North (sample)', 'East (sample)', 'West (sample)'])
    expect(() => positionDelta(snapshot(9, four), without, TEAM)).toThrow()
    expect(() => positionDelta(without, snapshot(9, four), TEAM)).toThrow()
  })
})
