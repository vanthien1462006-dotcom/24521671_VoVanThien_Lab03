import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { StandingsSnapshot } from '../types/streak.ts'
import { deltaText, StandingsDelta } from './StandingsDelta.tsx'

const TEAM = 'Man Dan FC'

function snapshot(matchday: number, order: string[]): StandingsSnapshot {
  return { matchday, rows: order.map((team, index) => ({ team, played: matchday, points: 20 - index * 3, position: index + 1 })) }
}

const previous = snapshot(6, ['North (sample)', 'East (sample)', TEAM, 'West (sample)'])
const secondFromBottom = snapshot(7, ['North (sample)', 'East (sample)', TEAM, 'West (sample)'])
const bottom = snapshot(7, ['North (sample)', 'East (sample)', 'West (sample)', TEAM])
const higher = snapshot(7, ['North (sample)', TEAM, 'East (sample)', 'West (sample)'])

afterEach(() => {
  cleanup()
})

describe('deltaText', () => {
  it('words a move up, a drop and no change', () => {
    expect(deltaText(1, 6)).toBe('Up 1 place since matchday 6')
    expect(deltaText(2, 6)).toBe('Up 2 places since matchday 6')
    expect(deltaText(-1, 6)).toBe('Down 1 place since matchday 6')
    expect(deltaText(0, 6)).toBe('No change since matchday 6')
  })
})

describe('StandingsDelta', () => {
  it('renders a table with a caption and one row per team', () => {
    render(<StandingsDelta team={TEAM} previous={previous} current={secondFromBottom} />)
    const table = screen.getByRole('table', { name: /Standings after matchday 7/ })
    expect(within(table).getAllByRole('row')).toHaveLength(5)
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Position', 'Team', 'Played', 'Points'])
  })

  it('shows a text badge when the team is second from bottom', () => {
    render(<StandingsDelta team={TEAM} previous={previous} current={secondFromBottom} />)
    const row = screen.getByRole('row', { name: /Man Dan FC/ })
    expect(within(row).getByText('Second from bottom')).toBeTruthy()
    expect(screen.getByText('Man Dan FC: No change since matchday 6')).toBeTruthy()
  })

  it('shows no badge at the bottom or higher up, and words the move', () => {
    const { rerender } = render(<StandingsDelta team={TEAM} previous={previous} current={bottom} />)
    expect(screen.queryByText('Second from bottom')).toBeNull()
    expect(screen.getByText('Man Dan FC: Down 1 place since matchday 6')).toBeTruthy()
    rerender(<StandingsDelta team={TEAM} previous={previous} current={higher} />)
    expect(screen.queryByText('Second from bottom')).toBeNull()
    expect(screen.getByText('Man Dan FC: Up 1 place since matchday 6')).toBeTruthy()
  })

  it('marks the team row with a row header and in text, not by colour alone', () => {
    render(<StandingsDelta team={TEAM} previous={previous} current={secondFromBottom} />)
    const row = screen.getByRole('row', { name: /Man Dan FC/ })
    expect(within(row).getByRole('rowheader').textContent).toContain('3')
    expect(row.getAttribute('aria-current')).toBe('true')
  })
})
