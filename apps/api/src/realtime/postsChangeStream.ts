import * as z from 'zod/v4'
import type { Publisher } from './pusher.ts'

export const POSTS_CHANNEL = 'posts'
export const INSERTED_EVENT = 'inserted'

/** The members of a MongoDB change stream this module uses. */
export interface ChangeStreamLike {
  on(event: 'change', listener: (change: unknown) => void): unknown
  on(event: 'error', listener: (error: unknown) => void): unknown
  close(): Promise<unknown>
}

/** A collection that can be watched. Tests inject a fake; production passes the Mongoose collection. */
export interface PostsCollection {
  watch(pipeline: Record<string, unknown>[]): ChangeStreamLike
}

export interface PostsChangeStreamOptions {
  collection: PostsCollection
  publisher: Publisher
  /** Called once when the stream itself fails; the stream is closed afterwards. */
  onError: (error: unknown) => void
  /** Called when one publish fails. The stream keeps running. */
  onPublishError?: (error: unknown) => void
}

export interface PostsChangeStreamHandle {
  stop(): Promise<void>
}

const InsertChangeSchema = z.object({
  operationType: z.literal('insert'),
  fullDocument: z.object({
    _id: z.custom<{ toString(): string }>((value) => value !== null && value !== undefined),
    authorUid: z.string(),
    username: z.string(),
    caption: z.string(),
    mediaUrl: z.string(),
    createdAt: z.date(),
    updatedAt: z.date().optional(),
  }),
})

const INSERT_PIPELINE = [{ $match: { operationType: 'insert' } }]

/**
 * Publishes every inserted post to Pusher. Only inserts are watched. The payload
 * is the full document with `_id` as a string and dates as ISO strings; internal
 * fields such as `__v` are not sent.
 */
export function startPostsChangeStream(options: PostsChangeStreamOptions): PostsChangeStreamHandle {
  const { collection, publisher, onError, onPublishError } = options
  const stream = collection.watch(INSERT_PIPELINE)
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
    const parsed = InsertChangeSchema.safeParse(change)
    if (!parsed.success) {
      return
    }
    const doc = parsed.data.fullDocument
    const payload = {
      _id: doc._id.toString(),
      authorUid: doc.authorUid,
      username: doc.username,
      caption: doc.caption,
      mediaUrl: doc.mediaUrl,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: (doc.updatedAt ?? doc.createdAt).toISOString(),
    }
    publisher.trigger(POSTS_CHANNEL, INSERTED_EVENT, payload).catch((error: unknown) => {
      onPublishError?.(error)
    })
  })

  stream.on('error', (error) => {
    onError(error)
    void stop().catch(() => undefined)
  })

  return { stop }
}
