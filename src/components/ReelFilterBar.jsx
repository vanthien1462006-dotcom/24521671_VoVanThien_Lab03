import { useId } from 'react'
import { useAppDispatch } from '../context/AppContext.js'
import styles from './ReelFilterBar.module.css'

const PLAYER_LABELS = Object.freeze({ himass: 'Himass', tanvuu: 'TanVuu' })

/** @param {string} slug */
function formatStage(slug) {
  const words = slug.replaceAll('-', ' ')
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}

/**
 * Player and stage filters for the reels feed. Values come in as props and changes go out as reducer
 * actions, so the bar subscribes to the dispatch context only. Option values are stable slugs.
 * Player names are filter labels for sample data; they are not claims about real events.
 * @param {{
 *   options: import('./recoilTelemetry.contract.js').ReelFilterOptions,
 *   player: string,
 *   stage: string,
 *   visibleCount: number,
 *   totalCount: number,
 * }} props
 */
export function ReelFilterBar({ options, player, stage, visibleCount, totalCount }) {
  const dispatch = useAppDispatch()
  const playerId = useId()
  const stageId = useId()

  return (
    <form
      className={styles.bar}
      role="search"
      aria-label="Filter reels"
      onSubmit={(event) => event.preventDefault()}
    >
      <label className={styles.field} htmlFor={playerId}>
        Player
        <select
          id={playerId}
          value={player}
          onChange={(event) => dispatch({ type: 'SET_REEL_PLAYER', reelPlayer: event.target.value })}
        >
          <option value="all">All players</option>
          {options.players.map((tag) => (
            <option key={tag} value={tag}>
              {PLAYER_LABELS[tag] ?? tag}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field} htmlFor={stageId}>
        Stage
        <select
          id={stageId}
          value={stage}
          onChange={(event) => dispatch({ type: 'SET_REEL_STAGE', reelStage: event.target.value })}
        >
          <option value="all">All stages</option>
          {options.stages.map((slug) => (
            <option key={slug} value={slug}>
              {formatStage(slug)}
            </option>
          ))}
        </select>
      </label>
      <output className={styles.count} role="status" aria-live="polite">
        Showing {visibleCount} of {totalCount} reels
      </output>
    </form>
  )
}
