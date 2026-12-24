import { useCallback, useEffect, useMemo, useRef } from 'react'
import { createQueueFlusher } from '../lib/offlineQueue.ts'
import type { FlushReport } from '../lib/offlineQueue.ts'
import type { ClientRequestId, QueueRecord, QueueStore } from '../types/offlineQueue.ts'

/** The part of `window` the queue needs; injected in tests. */
export interface OnlineTarget {
  navigator: { onLine: boolean }
  addEventListener: (type: 'online', listener: EventListener) => void
  removeEventListener: (type: 'online', listener: EventListener) => void
}

export interface UseOfflineQueueOptions {
  store: QueueStore
  /** Defaults to `window`. */
  target?: OnlineTarget
  getToken: () => Promise<string>
  /** Signs, uploads and creates one queued post. */
  send: (record: QueueRecord, token: string) => Promise<void>
  /** Called once on mount with the items a previous page left in the queue. */
  onRestore: (records: QueueRecord[]) => void
  /** Called after each flush. */
  onFlushed: (report: FlushReport) => void
}

export interface OfflineQueue {
  isOnline: () => boolean
  enqueue: (record: QueueRecord) => Promise<void>
  remove: (clientRequestId: ClientRequestId) => Promise<void>
  /** Sends what is queued now; joins a flush that is already running. */
  flush: () => Promise<FlushReport>
}

/**
 * The offline post queue (Bonus 1, 13.4.1). It flushes on mount (items left by a previous
 * page) and on every `online` event, and removes its listener on unmount.
 */
export function useOfflineQueue(options: UseOfflineQueueOptions): OfflineQueue {
  const { store } = options
  const target: OnlineTarget = options.target ?? window
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })

  const flush = useMemo(() => {
    const run = createQueueFlusher({
      store,
      getToken: () => latest.current.getToken(),
      send: (record, token) => latest.current.send(record, token),
    })
    return async () => {
      const report = await run()
      latest.current.onFlushed(report)
      return report
    }
  }, [store])

  useEffect(() => {
    let active = true
    const onOnline = () => {
      void flush()
    }
    target.addEventListener('online', onOnline)
    void store.list().then((records) => {
      if (!active) {
        return
      }
      if (records.length > 0) {
        latest.current.onRestore(records)
      }
      if (target.navigator.onLine && records.some((item) => item.failed !== true)) {
        void flush()
      }
    })
    return () => {
      active = false
      target.removeEventListener('online', onOnline)
    }
  }, [store, target, flush])

  const isOnline = useCallback(() => target.navigator.onLine, [target])
  const enqueue = useCallback((record: QueueRecord) => store.put(record), [store])
  const remove = useCallback((clientRequestId: ClientRequestId) => store.remove(clientRequestId), [store])

  return { isOnline, enqueue, remove, flush }
}
