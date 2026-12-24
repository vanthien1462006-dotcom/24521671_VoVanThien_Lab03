import type { StandingsSnapshot } from '../types/streak.ts'

export interface BottomStatus {
  position: number
  /** 1 for the bottom team, 2 for second from bottom. */
  fromBottom: number
  isSecondFromBottom: boolean
}

function positionOf(snapshot: StandingsSnapshot, team: string): number {
  const row = snapshot.rows.find((candidate) => candidate.team === team)
  if (row === undefined) {
    throw new Error(`${team} is not in the standings for matchday ${snapshot.matchday}`)
  }
  return row.position
}

/** Where the team stands from the bottom. Positions are taken as given, so ties on points keep their order. */
export function getBottomStatus(snapshot: StandingsSnapshot, team: string): BottomStatus {
  const position = positionOf(snapshot, team)
  const fromBottom = snapshot.rows.length - position + 1
  return { position, fromBottom, isSecondFromBottom: fromBottom === 2 }
}

/** Places gained between two snapshots: positive means the team moved up the table. */
export function positionDelta(previous: StandingsSnapshot, current: StandingsSnapshot, team: string): number {
  return positionOf(previous, team) - positionOf(current, team)
}
