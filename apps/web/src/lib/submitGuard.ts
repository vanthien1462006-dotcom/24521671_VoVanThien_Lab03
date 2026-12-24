import type { ClientRequestId } from '../types/offlineQueue.ts'

export interface SubmitGuard {
  /**
   * Runs `work` unless a submission with this id is already running; a repeat call gets
   * the running promise instead of starting the work again. Other ids run in parallel.
   * The id is released when the work settles, whether it succeeds, fails or is aborted.
   */
  run<T>(clientRequestId: ClientRequestId, work: () => Promise<T>): Promise<T>
  isRunning(clientRequestId: ClientRequestId): boolean
}

/** One submission per `clientRequestId` at a time (Bonus 1). Synchronous, so a fast double click cannot slip through. */
export function createSubmitGuard(): SubmitGuard {
  const running = new Map<ClientRequestId, Promise<unknown>>()
  return {
    run<T>(clientRequestId: ClientRequestId, work: () => Promise<T>): Promise<T> {
      const current = running.get(clientRequestId)
      if (current !== undefined) {
        return current as Promise<T>
      }
      let settled = false
      const started = (async () => {
        try {
          return await work()
        } finally {
          settled = true
          running.delete(clientRequestId)
        }
      })()
      // A work that throws synchronously has already settled here; it must not stay locked.
      if (!settled) {
        running.set(clientRequestId, started)
      }
      return started
    },
    isRunning(clientRequestId) {
      return running.has(clientRequestId)
    },
  }
}
