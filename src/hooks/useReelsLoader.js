import { useEffect, useState } from 'react'
import { fetchReels } from '../api/reels.js'
import { demoReels } from '../data/demoReels.js'

const EMPTY_NOTICE = 'Showing local sample Reels. They are interface demos, not verified match footage or telemetry.'
const UNAVAILABLE_NOTICE = 'Reels API is unavailable. Showing local sample Reels for interface and playback checks only.'

/**
 * Loads reels from the API and falls back to the labelled demo reels when the API is empty or down.
 * Returns null when the request was aborted: that is a normal outcome, not an error.
 * @param {{ fetchReelsFn: (options: { signal?: AbortSignal }) => Promise<readonly object[]>, demo: readonly object[], signal?: AbortSignal }} options
 * @returns {Promise<{ reels: readonly object[], source: 'api' | 'demo', notice: string } | null>}
 */
export async function loadReels({ fetchReelsFn, demo, signal }) {
  try {
    const items = await fetchReelsFn({ signal })
    if (items.length > 0) return { reels: items, source: 'api', notice: '' }
    return { reels: demo, source: 'demo', notice: EMPTY_NOTICE }
  } catch (reason) {
    if (reason?.name === 'AbortError') return null
    return { reels: demo, source: 'demo', notice: UNAVAILABLE_NOTICE }
  }
}

/**
 * Starts one load and returns its cleanup, which aborts the request. Nothing is dispatched after cleanup.
 * @param {{ dispatch: (action: object) => void, onNotice: (notice: string) => void, fetchReelsFn?: typeof fetchReels, demo?: readonly object[] }} options
 * @returns {() => void}
 */
export function startReelsLoad({ dispatch, onNotice, fetchReelsFn = fetchReels, demo = demoReels }) {
  const controller = new AbortController()
  loadReels({ fetchReelsFn, demo, signal: controller.signal }).then((result) => {
    if (!result || controller.signal.aborted) return
    dispatch({ type: 'SET_REELS', reels: result.reels, source: result.source })
    onNotice(result.notice)
  })
  return () => controller.abort()
}

/**
 * Loads the reels once into the app reducer and returns the notice to show for demo data.
 * @param {(action: object) => void} dispatch
 * @returns {{ notice: string }}
 */
export function useReelsLoader(dispatch) {
  const [notice, setNotice] = useState('')

  useEffect(() => startReelsLoad({ dispatch, onNotice: setNotice }), [dispatch])

  return { notice }
}
