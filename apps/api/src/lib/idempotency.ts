import * as z from 'zod/v4'

/** One submit intent (Bonus 1, TASK_DECOMPOSITION 13.4.1). */
export const ClientRequestIdSchema = z.uuid()

/** MongoDB answers a unique-index clash with code 11000. */
export function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && Reflect.get(error, 'code') === 11000
}

export type IdempotentOutcome<T> = { status: 201 | 200; record: T } | { status: 409 }

export interface CreateIdempotentlyOptions<T> {
  clientRequestId: string | undefined
  /** The verified uid of the caller. */
  ownerUid: string
  ownerOf: (record: T) => string
  find: (clientRequestId: string) => Promise<T | null>
  create: () => Promise<T>
  /** Which create errors mean "a unique key clashed". Defaults to `isDuplicateKeyError`. */
  isDuplicate?: (error: unknown) => boolean
}

/**
 * Creates at most one record per `clientRequestId`. A repeat from the same owner gets the
 * stored record with 200, also when it loses a concurrent insert race; a repeat from
 * another owner gets 409. Without an id every call creates.
 */
export async function createIdempotently<T>(options: CreateIdempotentlyOptions<T>): Promise<IdempotentOutcome<T>> {
  const { clientRequestId, ownerUid, ownerOf, find, create, isDuplicate = isDuplicateKeyError } = options
  if (clientRequestId === undefined) {
    return { status: 201, record: await create() }
  }
  const settle = (stored: T): IdempotentOutcome<T> =>
    ownerOf(stored) === ownerUid ? { status: 200, record: stored } : { status: 409 }

  const existing = await find(clientRequestId)
  if (existing) {
    return settle(existing)
  }
  try {
    return { status: 201, record: await create() }
  } catch (error) {
    if (!isDuplicate(error)) {
      throw error
    }
    const winner = await find(clientRequestId)
    if (!winner) {
      // Another unique key clashed (for example the matchday); let the caller map it.
      throw error
    }
    return settle(winner)
  }
}
