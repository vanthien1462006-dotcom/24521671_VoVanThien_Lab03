import type { ClientRequestId, QueueRecord, QueueStore } from '../types/offlineQueue.ts'

export const QUEUE_DB_NAME = 'l6-offline'
export const QUEUE_STORE_NAME = 'posts'
const QUEUE_DB_VERSION = 1

/** Wraps one IndexedDB request in a promise that rejects on `onerror`. */
function settle<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

/** Resolves when the transaction commits; rejects when it fails or aborts. */
function done(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'))
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
  })
}

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(QUEUE_DB_NAME, QUEUE_DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(QUEUE_STORE_NAME)) {
        db.createObjectStore(QUEUE_STORE_NAME, { keyPath: 'clientRequestId' })
      }
    }
    request.onsuccess = () => {
      const db = request.result
      // Another tab is upgrading the database: let it, and open again on the next call.
      db.onversionchange = () => db.close()
      resolve(db)
    }
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'))
    request.onblocked = () => reject(new Error('IndexedDB open is blocked by another tab'))
  })
}

function isQueueRecord(value: unknown): value is QueueRecord {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const record = value as Record<string, unknown>
  return (
    typeof record.clientRequestId === 'string' &&
    typeof record.caption === 'string' &&
    record.file instanceof Blob &&
    typeof record.createdAt === 'number' &&
    typeof record.attempts === 'number'
  )
}

/**
 * The browser queue: database `l6-offline`, object store `posts`, key `clientRequestId`.
 * Native `indexedDB` only (D26); the `Blob` of the chosen file is stored as it is.
 * Each call opens the database, does one transaction and closes it again.
 */
export function idbQueueStore(factory: IDBFactory = indexedDB): QueueStore {
  async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open(factory)
    try {
      const transaction = db.transaction(QUEUE_STORE_NAME, mode)
      const committed = done(transaction)
      // If the request fails first, the transaction's own rejection must not go unhandled.
      committed.catch(() => undefined)
      const result = await settle(work(transaction.objectStore(QUEUE_STORE_NAME)))
      await committed
      return result
    } finally {
      db.close()
    }
  }

  return {
    async put(record: QueueRecord) {
      await withStore('readwrite', (store) => store.put(record))
    },
    async list() {
      const values: unknown[] = await withStore('readonly', (store) => store.getAll())
      // Anything that is not a whole record (an older shape, a broken write) is left out.
      return values.filter(isQueueRecord)
    },
    async remove(clientRequestId: ClientRequestId) {
      await withStore('readwrite', (store) => store.delete(clientRequestId))
    },
  }
}
