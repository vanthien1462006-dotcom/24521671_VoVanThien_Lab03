/** @typedef {import('../context/appReducer.contract.js').EvidenceClip} EvidenceClip */

/**
 * Selects evidence clips by their single tag. `all` is the unfiltered sentinel used by the app.
 * @param {readonly EvidenceClip[]} clips
 * @param {string} filterTag
 * @returns {readonly EvidenceClip[]}
 */
export function filterEvidenceClips(clips, filterTag = 'all') {
  if (!Array.isArray(clips)) throw new TypeError('clips must be an array')
  if (typeof filterTag !== 'string') throw new TypeError('filterTag must be a string')
  if (filterTag === 'all') return clips
  return clips.filter((clip) => clip.tag === filterTag)
}

/**
 * Derives a bounded page from an already filtered list. Empty lists still have one page so the
 * pagination controls never expose a zero-page state.
 * @param {readonly EvidenceClip[]} clips
 * @param {number} page
 * @param {number} pageSize
 * @returns {{ totalPages: number, currentPage: number, visibleItems: readonly EvidenceClip[] }}
 */
export function selectEvidencePage(clips, page, pageSize = 6) {
  if (!Array.isArray(clips)) throw new TypeError('clips must be an array')
  if (!Number.isInteger(page) || page < 1) throw new TypeError('page must be a positive integer')
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new TypeError('pageSize must be a positive integer')

  const totalPages = Math.max(1, Math.ceil(clips.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const visibleItems = Object.freeze(clips.slice(startIndex, startIndex + pageSize))
  return Object.freeze({ totalPages, currentPage, visibleItems })
}
