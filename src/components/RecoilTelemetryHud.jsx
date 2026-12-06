import { getTelemetryBadge } from './telemetryBadge.js'
import styles from './RecoilTelemetryHud.module.css'

/** @param {number} value @param {string} unit @param {number} digits */
function formatMetric(value, unit, digits) {
  return Number.isFinite(value) ? `${value.toFixed(digits)}${unit}` : 'n/a'
}

/**
 * Telemetry overlay for one reel. Shows fps, vertical recoil and sync offset, plus a text badge so the
 * status never depends on colour alone. Renders nothing when the frame rate is missing or invalid.
 * All values in this project are sample data, not verified match telemetry.
 * @param {{ telemetry?: import('./recoilTelemetry.contract.js').ReelTelemetry }} props
 */
export function RecoilTelemetryHud({ telemetry }) {
  if (!telemetry || !Number.isFinite(telemetry.fps) || telemetry.fps < 0) return null
  const badge = getTelemetryBadge(telemetry.fps)

  return (
    <aside className={styles.hud} aria-label="Recoil telemetry, sample data">
      <dl className={styles.metrics}>
        <dt>FPS</dt>
        <dd>{formatMetric(telemetry.fps, '', 1)}</dd>
        <dt>Vertical recoil</dt>
        <dd>{formatMetric(telemetry.verticalRecoilDeg, '°', 1)}</dd>
        <dt>Sync offset</dt>
        <dd>{formatMetric(telemetry.syncOffsetMs, ' ms', 0)}</dd>
      </dl>
      <p className={styles.badge} data-state={badge}>
        {badge}
      </p>
    </aside>
  )
}
