import { useId } from 'react'
import { useAppDispatch, useAppState } from '../context/AppContext.js'
import { filterEvidenceClips, selectEvidencePage } from './evidenceSelectors.js'
import styles from './EvidenceGrid.module.css'

export function EvidenceGrid() {
  const headingId = useId()
  const filterId = useId()
  const { evidenceList, filterTag, currentPage, pageSize } = useAppState()
  const dispatch = useAppDispatch()
  const filterTags = [...new Set(evidenceList.map((clip) => clip.tag).filter(Boolean))].toSorted()
  const filteredClips = filterEvidenceClips(evidenceList, filterTag)
  const { totalPages, currentPage: visiblePage, visibleItems } = selectEvidencePage(filteredClips, currentPage, pageSize)

  function handleFilterChange(event) {
    dispatch({ type: 'SET_FILTER_TAG', filterTag: event.target.value })
  }

  function movePage(delta) {
    dispatch({ type: 'SET_CURRENT_PAGE', currentPage: visiblePage + delta })
  }

  return (
    <section className={styles.grid} aria-labelledby={headingId}>
      <header className={styles.header}>
        <h2 id={headingId}>Evidence archive</h2>
        <label className={styles.filter} htmlFor={filterId}>
          Filter by tag
          <select id={filterId} value={filterTag} onChange={handleFilterChange}>
            <option value="all">All evidence</option>
            {filterTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </label>
      </header>

      <output className={styles.count} role="status" aria-live="polite">
        {filteredClips.length} evidence clip{filteredClips.length === 1 ? '' : 's'}
      </output>

      {visibleItems.length > 0 ? (
        <ol className={styles.items} aria-label="Evidence clips">
          {visibleItems.map((clip) => (
            <li key={clip._id}>
              <article className={styles.card}>
                <h3>{clip.title || clip._id}</h3>
                <dl className={styles.metadata}>
                  {clip.player && (
                    <>
                      <dt>Player</dt>
                      <dd>{clip.player}</dd>
                    </>
                  )}
                  {clip.tag && (
                    <>
                      <dt>Tag</dt>
                      <dd>{clip.tag}</dd>
                    </>
                  )}
                </dl>
              </article>
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>No evidence clips match this filter.</p>
      )}

      <nav className={styles.pagination} aria-label="Evidence pages">
        <button type="button" onClick={() => movePage(-1)} disabled={visiblePage <= 1}>
          Previous
        </button>
        <output aria-live="polite">Page {visiblePage} of {totalPages}</output>
        <button type="button" onClick={() => movePage(1)} disabled={visiblePage >= totalPages}>
          Next
        </button>
      </nav>
    </section>
  )
}
