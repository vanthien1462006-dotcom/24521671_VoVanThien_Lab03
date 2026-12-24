import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SAMPLE_MATCHES, SAMPLE_SEASON_LABEL } from '../data/sampleSeason.ts'
import type { MatchResult } from '../types/streak.ts'
import { useMatchday } from './useMatchday.ts'
import type { PusherFactory } from './usePusherDelta.ts'

function makeMatch(matchday: number, result: MatchResult['result'] = 'L'): MatchResult {
  const [goalsFor, goalsAgainst] = result === 'W' ? [1, 0] : result === 'D' ? [0, 0] : [0, 1]
  return {
    _id: `match-${matchday}`,
    matchday,
    opponent: `Opponent ${matchday} (sample)`,
    result,
    goalsFor,
    goalsAgainst,
    playedAt: new Date(Date.UTC(2026, 8, matchday)).toISOString(),
  }
}

function createFakePusher() {
  let handler: ((data: unknown) => void) | undefined
  const channel = {
    bind: vi.fn((_event: string, next: (data: unknown) => void) => {
      handler = next
    }),
    unbind_all: vi.fn(),
  }
  const client = { subscribe: vi.fn(() => channel), unsubscribe: vi.fn(), disconnect: vi.fn() }
  const factory = vi.fn<PusherFactory>(() => client)
  return {
    factory,
    client,
    channel,
    emit(data: unknown) {
      act(() => {
        handler?.(data)
      })
    },
  }
}

const config = { key: 'k', cluster: 'c' }

function matchdays(matches: readonly MatchResult[]): number[] {
  return matches.map((match) => match.matchday)
}

afterEach(() => {
  cleanup()
})

describe('useMatchday', () => {
  it('loads matches and lists them newest matchday first', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([makeMatch(1, 'W'), makeMatch(3), makeMatch(2)]))
    const { result } = renderHook(() => useMatchday({ load, pusherConfig: config, createPusher: pusher.factory }))

    expect(result.current.source).toBe('loading')
    await waitFor(() => expect(result.current.source).toBe('api'))
    expect(matchdays(result.current.matches)).toEqual([3, 2, 1])
    expect(result.current.notice).toBeUndefined()
  })

  it('passes an abort signal and aborts it on unmount', async () => {
    const pusher = createFakePusher()
    let received: AbortSignal | undefined
    const load = vi.fn((signal: AbortSignal) => {
      received = signal
      return new Promise<MatchResult[]>(() => undefined)
    })
    const { unmount } = renderHook(() => useMatchday({ load, pusherConfig: config, createPusher: pusher.factory }))
    expect(received?.aborted).toBe(false)
    unmount()
    expect(received?.aborted).toBe(true)
  })

  it('falls back to the labelled sample season with a notice when loading fails', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.reject(new Error('offline')))
    const { result } = renderHook(() => useMatchday({ load, pusherConfig: config, createPusher: pusher.factory }))

    await waitFor(() => expect(result.current.source).toBe('sample'))
    expect(result.current.matches).toHaveLength(SAMPLE_MATCHES.length)
    expect(result.current.notice).toContain(SAMPLE_SEASON_LABEL)
  })

  it('listens on matchday / result-recorded and merges new results without duplicates', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.resolve([makeMatch(1, 'W'), makeMatch(2)]))
    const { result } = renderHook(() => useMatchday({ load, pusherConfig: config, createPusher: pusher.factory }))
    await waitFor(() => expect(result.current.source).toBe('api'))

    expect(pusher.client.subscribe).toHaveBeenCalledWith('matchday')
    expect(pusher.channel.bind).toHaveBeenCalledWith('result-recorded', expect.any(Function))
    pusher.emit(makeMatch(3))
    pusher.emit(makeMatch(3))
    pusher.emit(makeMatch(2))
    pusher.emit({ ...makeMatch(4), result: 'W' })
    expect(matchdays(result.current.matches)).toEqual([3, 2, 1])
  })

  it('keeps a result that arrives before the load finishes', async () => {
    const pusher = createFakePusher()
    let resolveLoad: (matches: MatchResult[]) => void = () => undefined
    const load = vi.fn(() => new Promise<MatchResult[]>((resolve) => (resolveLoad = resolve)))
    const { result } = renderHook(() => useMatchday({ load, pusherConfig: config, createPusher: pusher.factory }))

    pusher.emit(makeMatch(3))
    await act(async () => resolveLoad([makeMatch(2), makeMatch(1, 'W')]))
    expect(matchdays(result.current.matches)).toEqual([3, 2, 1])
  })

  it('does not mix realtime results into the sample season', async () => {
    const pusher = createFakePusher()
    const load = vi.fn(() => Promise.reject(new Error('offline')))
    const { result } = renderHook(() => useMatchday({ load, pusherConfig: config, createPusher: pusher.factory }))
    await waitFor(() => expect(result.current.source).toBe('sample'))

    pusher.emit(makeMatch(99))
    expect(result.current.matches.some((match) => match.matchday === 99)).toBe(false)
  })
})
