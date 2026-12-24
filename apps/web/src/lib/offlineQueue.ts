import type { ClientRequestId, QueueRecord, QueueStore } from '../types/offlineQueue.ts'
import { SubmitStepError } from './submitEvidencePost.ts'

function copy(record: QueueRecord): QueueRecord {
  return { ...record }
}

/** A queue kept in memory, for tests. The browser uses `idbQueueStore`. */
export function memoryQueueStore(initial: readonly QueueRecord[] = []): QueueStore {
  const records = new Map<ClientRequestId, QueueRecord>(initial.map((record) => [record.clientRequestId, copy(record)]))
  return {
    put(record) {
      records.set(record.clientRequestId, copy(record))
      return Promise.resolve()
    },
    list() {
      return Promise.resolve([...records.values()].map(copy))
    },
    remove(clientRequestId) {
      records.delete(clientRequestId)
      return Promise.resolve()
    },
  }
}

/** `network`: stop and try again when online. `rejected`: a 4xx answer, never retried. `later`: stop, keep the item. */
export type FlushErrorKind = 'network' | 'rejected' | 'later'

const STATUS_IN_MESSAGE = /status (\d{3})\b/

function* causes(error: unknown): Generator<unknown> {
  let current: unknown = error
  for (let depth = 0; depth < 5 && current !== undefined; depth += 1) {
    yield current
    current = current instanceof Error ? current.cause : undefined
  }
}

/**
 * Sorts a failed send. The network helpers report HTTP answers only in their message
 * ("… failed with status 409"), so the status is read from there.
 */
export function classifyFlushError(error: unknown): FlushErrorKind {
  for (const item of causes(error)) {
    if (item instanceof TypeError) {
      return 'network'
    }
    if (item instanceof SubmitStepError && item.reason === 'timeout') {
      return 'network'
    }
    if (item instanceof Error) {
      if (/network error/i.test(item.message)) {
        return 'network'
      }
      const status = STATUS_IN_MESSAGE.exec(item.message)?.[1]
      if (status !== undefined) {
        const code = Number(status)
        return code >= 400 && code < 500 ? 'rejected' : 'later'
      }
    }
  }
  return 'later'
}

export interface FlushOptions {
  store: QueueStore
  /** A fresh Firebase ID token, asked for once per item. */
  getToken: () => Promise<string>
  /** Signs, uploads and creates one queued post with its `clientRequestId`. */
  send: (record: QueueRecord, token: string) => Promise<void>
  classify?: (error: unknown) => FlushErrorKind
}

export interface FlushReport {
  sent: ClientRequestId[]
  rejected: ClientRequestId[]
  /** The item the flush stopped at, if it stopped early. */
  stoppedAt: ClientRequestId | undefined
}

/**
 * Sends queued posts oldest first. Each sent item is removed; a 4xx answer marks the item
 * failed and the flush goes on; a network failure (or any other error) stops the flush and
 * keeps that item and the rest for the next one. Items marked failed are skipped.
 */
export async function flushQueue({ store, getToken, send, classify = classifyFlushError }: FlushOptions): Promise<FlushReport> {
  const report: FlushReport = { sent: [], rejected: [], stoppedAt: undefined }
  const waiting = (await store.list()).filter((item) => item.failed !== true).sort((a, b) => a.createdAt - b.createdAt)
  for (const item of waiting) {
    let token: string
    try {
      token = await getToken()
    } catch {
      report.stoppedAt = item.clientRequestId
      return report
    }
    try {
      await send(item, token)
      await store.remove(item.clientRequestId)
      report.sent.push(item.clientRequestId)
    } catch (error) {
      const attempts = item.attempts + 1
      if (classify(error) === 'rejected') {
        await store.put({ ...item, attempts, failed: true })
        report.rejected.push(item.clientRequestId)
        continue
      }
      await store.put({ ...item, attempts })
      report.stoppedAt = item.clientRequestId
      return report
    }
  }
  return report
}

/** A flush function that joins a running flush instead of starting a second one, so no item is sent twice. */
export function createQueueFlusher(options: FlushOptions): () => Promise<FlushReport> {
  let running: Promise<FlushReport> | undefined
  return () => {
    running ??= flushQueue(options).finally(() => {
      running = undefined
    })
    return running
  }
}
