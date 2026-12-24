import * as z from 'zod/v4'
import type { Publisher } from './pusher.ts'

export const MATCHDAY_CHANNEL = 'matchday'
export const RESULT_RECORDED_EVENT = 'result-recorded'

/** The members of a MongoDB change stream this module uses. */
export interface ChangeStreamLike {
  on(event: 'change', listener: (change: unknown) => void): unknown
  on(event: 'error', listener: (error: unknown) => void): unknown
  close(): Promise<unknown>
}

/** A collection that can be watched. Tests inject a fake; production passes the Mongoose model. */
export interface WatchableCollection {
  watch(pipeline: Record<string, unknown>[], options?: Record<string, unknown>): ChangeStreamLike
}

export interface CollectionChangeStreamOptions {
  collection: WatchableCollection
  channel: string
  event: string
  /** When set, updates are watched too (with the looked-up full document) and published on this event. */
  updateEvent?: string
  /** Builds the payload from an inserted or updated document, or returns undefined to skip a malformed one. */
  toPayload: (fullDocument: unknown) => Record<string, unknown> | undefined
  publisher: Publisher
  /** Called once when the stream itself fails; the stream is closed afterwards. */
  onError: (error: unknown) => void
  /** Called when one publish fails. The stream keeps running. */
  onPublishError?: (error: unknown) => void
}

export interface ChangeStreamHandle {
  stop(): Promise<void>
}

const INSERT_PIPELINE = [{ $match: { operationType: 'insert' } }]
const INSERT_AND_UPDATE_PIPELINE = [{ $match: { operationType: { $in: ['insert', 'update'] } } }]

const ChangeSchema = z.object({ operationType: z.enum(['insert', 'update']), fullDocument: z.unknown() })

/** An ObjectId or anything else whose string form is the id. */
export const DocumentIdSchema = z.custom<{ toString(): string }>((value) => value !== null && value !== undefined)

/**
 * Publishes every document inserted into `collection` on `channel` / `event`, and with
 * `updateEvent` every updated document too. Only what `toPayload` returns is sent, so internal
 * fields such as `__v` stay out.
 */
export function startCollectionChangeStream(options: CollectionChangeStreamOptions): ChangeStreamHandle {
  const { collection, channel, event, updateEvent, toPayload, publisher, onError, onPublishError } = options
  const stream =
    updateEvent === undefined
      ? collection.watch(INSERT_PIPELINE)
      : collection.watch(INSERT_AND_UPDATE_PIPELINE, { fullDocument: 'updateLookup' })
  let stopped = false

  async function stop(): Promise<void> {
    if (stopped) {
      return
    }
    stopped = true
    await stream.close()
  }

  stream.on('change', (change) => {
    if (stopped) {
      return
    }
    const parsed = ChangeSchema.safeParse(change)
    if (!parsed.success) {
      return
    }
    const isUpdate = parsed.data.operationType === 'update'
    if (isUpdate && updateEvent === undefined) {
      return
    }
    // An update of a document deleted meanwhile has a null full document: toPayload skips it.
    const payload = parsed.data.fullDocument === null ? undefined : toPayload(parsed.data.fullDocument)
    if (payload === undefined) {
      return
    }
    publisher.trigger(channel, isUpdate && updateEvent !== undefined ? updateEvent : event, payload).catch((error: unknown) => {
      onPublishError?.(error)
    })
  })

  stream.on('error', (error) => {
    onError(error)
    void stop().catch(() => undefined)
  })

  return { stop }
}

const MatchDocumentSchema = z.object({
  _id: DocumentIdSchema,
  matchday: z.number().int().min(1),
  opponent: z.string(),
  result: z.enum(['W', 'D', 'L']),
  goalsFor: z.number().int().min(0),
  goalsAgainst: z.number().int().min(0),
  playedAt: z.date(),
  createdAt: z.date(),
  updatedAt: z.date().optional(),
  clientRequestId: z.string().optional(),
})

/** The `result-recorded` payload: the match with `_id` as a string and dates as ISO strings. */
export function toMatchPayload(fullDocument: unknown): Record<string, unknown> | undefined {
  const parsed = MatchDocumentSchema.safeParse(fullDocument)
  if (!parsed.success) {
    return undefined
  }
  const doc = parsed.data
  return {
    _id: doc._id.toString(),
    matchday: doc.matchday,
    opponent: doc.opponent,
    result: doc.result,
    goalsFor: doc.goalsFor,
    goalsAgainst: doc.goalsAgainst,
    playedAt: doc.playedAt.toISOString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt).toISOString(),
    ...(doc.clientRequestId === undefined ? {} : { clientRequestId: doc.clientRequestId }),
  }
}
