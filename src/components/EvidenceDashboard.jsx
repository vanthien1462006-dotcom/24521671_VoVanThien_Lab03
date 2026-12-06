import { useState } from 'react'
import { useAppDispatch, useAppState } from '../context/AppContext.js'
import { ApprovalContext } from '../context/ApprovalContext.js'
import { createApprovalGate } from '../hooks/approvalGate.js'
import { useAgentTools } from '../hooks/useAgentTools.js'
import { ApprovalDialog } from './ApprovalDialog.jsx'
import { EvidenceGrid } from './EvidenceGrid.jsx'
import { ReelsFeed } from './ReelsFeed.jsx'
import { ChatWorkspace } from './ChatWorkspace.jsx'
import { ThemeToggle } from './ThemeToggle.jsx'
import { useEvidenceMcp } from '../hooks/useEvidenceMcp.js'
import { useReelsLoader } from '../hooks/useReelsLoader.js'
import styles from './EvidenceDashboard.module.css'

export function EvidenceDashboard() {
  const { activeTab, evidenceList, reels, appealDraft } = useAppState()
  const dispatch = useAppDispatch()
  // One gate per dashboard: the agent tools, the support-message tool and the dialog all share it.
  const [gate] = useState(createApprovalGate)
  useEvidenceMcp(evidenceList)
  useAgentTools({ reels, dispatch, gate })
  const { notice: reelsNotice } = useReelsLoader(dispatch)

  return (
    <ApprovalContext.Provider value={gate}>
      <section className={styles.dashboard} aria-labelledby="dashboard-title">
        <header className={styles.header}>
          <hgroup>
            <h2 id="dashboard-title">Evidence dashboard</h2>
            <p>Browse sample evidence records using the tag filter and page controls.</p>
          </hgroup>
          <ThemeToggle />
        </header>
        <p className={styles.notice} role="note">
          Sample interface data only; no verified match telemetry is loaded.
        </p>
        <nav className={styles.tabs} aria-label="Dashboard sections">
          <button type="button" aria-pressed={activeTab === 'evidence'} onClick={() => dispatch({ type: 'SET_ACTIVE_TAB', activeTab: 'evidence' })}>
            Evidence archive
          </button>
          <button type="button" aria-pressed={activeTab === 'reels'} onClick={() => dispatch({ type: 'SET_ACTIVE_TAB', activeTab: 'reels' })}>
            Reels
          </button>
          <button type="button" aria-pressed={activeTab === 'chat'} onClick={() => dispatch({ type: 'SET_ACTIVE_TAB', activeTab: 'chat' })}>
            Support chat
          </button>
        </nav>
        {appealDraft && activeTab !== 'chat' && (
          <p className={styles.notice} role="status">An appeal draft is waiting in Support chat.</p>
        )}
        {activeTab === 'reels' ? <ReelsFeed notice={reelsNotice} /> : activeTab === 'chat' ? <ChatWorkspace /> : <EvidenceGrid />}
      </section>
      <ApprovalDialog />
    </ApprovalContext.Provider>
  )
}
