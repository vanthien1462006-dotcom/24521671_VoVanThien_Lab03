import { getBottomStatus, positionDelta } from '../lib/standings.ts'
import type { StandingsSnapshot } from '../types/streak.ts'
import styles from './StandingsDelta.module.css'

export interface StandingsDeltaProps {
  team: string
  previous: StandingsSnapshot
  current: StandingsSnapshot
}

export function deltaText(delta: number, previousMatchday: number): string {
  const places = Math.abs(delta) === 1 ? 'place' : 'places'
  if (delta === 0) {
    return `No change since matchday ${previousMatchday}`
  }
  return `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta)} ${places} since matchday ${previousMatchday}`
}

/** The current table with the team's row marked in text, and its move since the previous matchday. */
export function StandingsDelta({ team, previous, current }: StandingsDeltaProps) {
  const status = getBottomStatus(current, team)
  const delta = positionDelta(previous, current, team)
  const rows = [...current.rows].sort((a, b) => a.position - b.position)

  return (
    <section className={styles.standings} aria-label="Standings">
      <p className={styles.delta}>
        {team}: {deltaText(delta, previous.matchday)}
      </p>
      <table className={styles.table}>
        <caption className={styles.caption}>Standings after matchday {current.matchday}</caption>
        <thead>
          <tr>
            <th scope="col">Position</th>
            <th scope="col">Team</th>
            <th scope="col">Played</th>
            <th scope="col">Points</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isTeam = row.team === team
            return (
              <tr key={row.team} className={isTeam ? styles.teamRow : undefined} aria-current={isTeam ? 'true' : undefined}>
                <th scope="row">{row.position}</th>
                <td>
                  {isTeam ? <strong>{row.team}</strong> : row.team}
                  {isTeam && status.isSecondFromBottom ? <span className={styles.badge}>Second from bottom</span> : null}
                </td>
                <td>{row.played}</td>
                <td>{row.points}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
