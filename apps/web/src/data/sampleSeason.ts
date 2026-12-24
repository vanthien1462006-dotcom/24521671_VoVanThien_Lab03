import type { Story } from './sampleFeed.ts'
import type { MatchResult, StandingsSnapshot } from '../types/streak.ts'

/** Shown wherever the season below is displayed. Every match, table and reaction is synthetic. */
export const SAMPLE_SEASON_LABEL = 'Sample data, not real match results.'

export const SAMPLE_TEAM = 'Man Dan FC'

/** A small inline SVG, so the sample view needs no network. Not a photo of anything real. */
function placeholderImage(label: string, hue: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">` +
    `<rect width="192" height="192" fill="hsl(${hue} 45% 28%)"/>` +
    `<text x="96" y="92" text-anchor="middle" font-family="sans-serif" font-size="18" fill="white">${label}</text>` +
    `<text x="96" y="120" text-anchor="middle" font-family="sans-serif" font-size="14" fill="white">Sample image</text>` +
    `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function match(matchday: number, opponent: string, goalsFor: number, goalsAgainst: number): Readonly<MatchResult> {
  const result = goalsFor > goalsAgainst ? 'W' : goalsFor === goalsAgainst ? 'D' : 'L'
  return Object.freeze({
    _id: `sample-match-${matchday}`,
    matchday,
    opponent: `${opponent} (sample)`,
    result,
    goalsFor,
    goalsAgainst,
    playedAt: new Date(Date.UTC(2026, 7, 1 + (matchday - 1) * 7, 14)).toISOString(),
  })
}

/** Oldest first. The last three are losses, so the sample streak is 3. */
export const SAMPLE_MATCHES: readonly Readonly<MatchResult>[] = Object.freeze([
  match(1, 'Westfield', 2, 1),
  match(2, 'Hillcrest', 1, 1),
  match(3, 'Northgate', 0, 2),
  match(4, 'Eastbrook', 1, 0),
  match(5, 'Hillcrest', 1, 3),
  match(6, 'Northgate', 0, 1),
  match(7, 'Lakeside', 0, 2),
])

function snapshot(matchday: number, table: ReadonlyArray<readonly [string, number]>): Readonly<StandingsSnapshot> {
  const rows = table.map(([team, points], index) =>
    Object.freeze({ team: team === SAMPLE_TEAM ? team : `${team} (sample)`, played: matchday, points, position: index + 1 }),
  )
  return Object.freeze({ matchday, rows: Object.freeze(rows) as StandingsSnapshot['rows'] })
}

/** The table before and after the latest matchday: the team drops from 4th to 5th of 6. */
export const SAMPLE_STANDINGS: Readonly<{ previous: Readonly<StandingsSnapshot>; current: Readonly<StandingsSnapshot> }> = Object.freeze({
  previous: snapshot(6, [
    ['Northgate', 16],
    ['Eastbrook', 12],
    ['Hillcrest', 10],
    [SAMPLE_TEAM, 7],
    ['Lakeside', 6],
    ['Westfield', 4],
  ]),
  current: snapshot(7, [
    ['Northgate', 19],
    ['Eastbrook', 13],
    ['Hillcrest', 11],
    ['Lakeside', 9],
    [SAMPLE_TEAM, 7],
    ['Westfield', 5],
  ]),
})

function reaction(index: number, hue: number, title: string): Readonly<Story> {
  return Object.freeze({ id: `sample-reaction-${index}`, title, mediaUrl: placeholderImage(`Reaction ${index}`, hue) })
}

export const SAMPLE_FAN_REACTIONS: readonly Readonly<Story>[] = Object.freeze([
  reaction(1, 0, 'Sample fan reaction 1'),
  reaction(2, 40, 'Sample fan reaction 2'),
  reaction(3, 220, 'Sample fan reaction 3'),
])
