import { EvidenceGrid } from './EvidenceGrid.jsx'
import { ThemeToggle } from './ThemeToggle.jsx'
import styles from './EvidenceDashboard.module.css'

export function EvidenceDashboard() {
  return (
    <section className={styles.dashboard} aria-labelledby="dashboard-title">
      <header className={styles.header}>
        <div>
          <h2 id="dashboard-title">Evidence dashboard</h2>
          <p>Browse sample evidence records using the tag filter and page controls.</p>
        </div>
        <ThemeToggle />
      </header>
      <p className={styles.notice} role="note">
        Sample interface data only; no verified match telemetry is loaded.
      </p>
      <EvidenceGrid />
    </section>
  )
}
