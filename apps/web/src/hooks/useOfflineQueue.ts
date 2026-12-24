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
  /**
   * False while a send cannot work yet, for example before Firebase has restored the
   * signed-in user after a reload. Flushing waits for it and starts when it turns true.
   * Defaults to true.
   */
  canFlush?: boolean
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
 * The offline post queue (Bonus 1, 13.4.1). It restores items left by a previous page on
 * mount, flushes when it can (online and `canFlush`) and on every `online` event, and
 * removes its listener on unmount.
 */
export function useOfflineQueue(options: UseOfflineQueueOptions): OfflineQueue {
  const { store } = options
  const canFlush = options.canFlush ?? true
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

  // Restore once on mount: show what a previous page left in the queue.
  useEffect(() => {
    let active = true
    void store.list().then((records) => {
      if (active && records.length > 0) {
        latest.current.onRestore(records)
      }
    })
    return () => {
      active = false
    }
  }, [store])

  // Flush on mount and whenever sending becomes possible, if anything is waiting.
  useEffect(() => {
    if (!canFlush || !target.navigator.onLine) {
      return
    }
    let active = true
    void store.list().then((records) => {
      if (active && records.some((item) => item.failed !== true)) {
        void flush()
      }
    })
    return () => {
      active = false
    }
  }, [store, target, flush, canFlush])

  const canFlushRef = useRef(canFlush)
  useEffect(() => {
    canFlushRef.current = canFlush
  })

  useEffect(() => {
    const onOnline = () => {
      if (canFlushRef.current) {
        void flush()
      }
    }
    target.addEventListener('online', onOnline)
    return () => {
      target.removeEventListener('online', onOnline)
    }
  }, [target, flush])

  const isOnline = useCallback(() => target.navigator.onLine, [target])
  const enqueue = useCallback((record: QueueRecord) => store.put(record), [store])
  const remove = useCallback((clientRequestId: ClientRequestId) => store.remove(clientRequestId), [store])

  return { isOnline, enqueue, remove, flush }
}
