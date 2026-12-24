import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SAMPLE_MATCHES, SAMPLE_SEASON_LABEL } from '../data/sampleSeason.ts'
import { MatchResultSchema } from '../types/streak.ts'
import type { MatchResult } from '../types/streak.ts'
import { usePusherDelta } from './usePusherDelta.ts'
import type { PusherConfig, PusherFactory } from './usePusherDelta.ts'

export const MATCHDAY_CHANNEL = 'matchday'
export const RESULT_RECORDED_EVENT = 'result-recorded'

export type MatchdaySource = 'loading' | 'api' | 'sample'

export interface UseMatchdayOptions {
  load: (signal: AbortSignal) => Promise<readonly MatchResult[]>
  pusherConfig: PusherConfig | undefined
  createPusher: PusherFactory
}

export interface Matchday {
  /** Newest matchday first. */
  matches: readonly MatchResult[]
  source: MatchdaySource
  /** Shown when the sample season replaces data the API could not give. */
  notice?: string
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/** One entry per `_id`, newest matchday first. Earlier lists win on a repeated id. */
function mergeNewestFirst(...lists: ReadonlyArray<readonly MatchResult[]>): MatchResult[] {
  const byId = new Map<string, MatchResult>()
  for (const list of lists) {
    for (const match of list) {
      if (!byId.has(match._id)) {
        byId.set(match._id, match)
      }
    }
  }
  return [...byId.values()].sort((a, b) => b.matchday - a.matchday)
}

/**
 * Loads the matches once, then adds `result-recorded` deltas without duplicates. A delta that
 * arrives during the load is kept. If the load fails, the labelled sample season is shown
 * instead and realtime results are not mixed into it.
 */
export function useMatchday({ load, pusherConfig, createPusher }: UseMatchdayOptions): Matchday {
  const [loaded, setLoaded] = useState<readonly MatchResult[]>([])
  const [deltas, setDeltas] = useState<readonly MatchResult[]>([])
  const [source, setSource] = useState<MatchdaySource>('loading')
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    const controller = new AbortController()
    loadRef
      .current(controller.signal)
      .then((matches) => {
        if (controller.signal.aborted) {
          return
        }
        setLoaded(matches)
        setSource('api')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return
        }
        setSource('sample')
      })
    return () => {
      controller.abort()
    }
  }, [])

  const handleResult = useCallback((match: MatchResult) => {
    setDeltas((current) => (current.some((item) => item._id === match._id) ? current : [match, ...current]))
  }, [])

  usePusherDelta({
    config: pusherConfig,
    createPusher,
    channel: MATCHDAY_CHANNEL,
    event: RESULT_RECORDED_EVENT,
    schema: MatchResultSchema,
    onInsert: handleResult,
  })

  return useMemo(() => {
    if (source === 'sample') {
      return {
        matches: mergeNewestFirst(SAMPLE_MATCHES),
        source,
        notice: `The matches could not be loaded, so a sample season is shown. ${SAMPLE_SEASON_LABEL}`,
      }
    }
    return { matches: mergeNewestFirst(deltas, loaded), source }
  }, [source, deltas, loaded])
}
