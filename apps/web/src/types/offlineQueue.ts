/**
 * Bonus 1 contract (TASK_DECOMPOSITION 13.4.1): idempotent submits and the offline post queue.
 * Types only; the logic lives in `lib/offlineQueue.ts`, `lib/submitGuard.ts` and `hooks/useOptimisticFeed.ts`.
 */

/**
 * A `crypto.randomUUID()` made once per user intent (one submit). Every retry and the
 * offline flush reuse it, so the API can answer a repeat with the stored document.
 */
export type ClientRequestId = string

/** The state of a post the server has not confirmed yet. */
export type PendingStatus = 'sending' | 'failed' | 'queued'

/** The network step that failed, named in the pending card's alert. */
export type SubmitStep = 'sign' | 'upload' | 'create'

/** A post shown in the feed before the server confirms it. */
export interface PendingEntry {
  clientRequestId: ClientRequestId
  caption: string
  /** An object URL of the chosen file, revoked when the entry goes away. */
  previewUrl: string
  status: PendingStatus
  /** Set only when `status` is `failed`. */
  failedStep?: SubmitStep
}

/** One queued submit, stored until it is sent. */
export interface QueueRecord {
  clientRequestId: ClientRequestId
  caption: string
  file: Blob
  /** Milliseconds since the epoch; the flush goes oldest first. */
  createdAt: number
  attempts: number
  /** Set when the server refused the item with a 4xx answer; it is not retried. */
  failed?: boolean
}

/** Where queued submits are kept: IndexedDB in the browser, memory in tests. */
export interface QueueStore {
  put(record: QueueRecord): Promise<void>
  list(): Promise<QueueRecord[]>
  remove(clientRequestId: ClientRequestId): Promise<void>
}
