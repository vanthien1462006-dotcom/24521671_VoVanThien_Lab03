import * as z from 'zod/v4'
import { DocumentIdSchema, startCollectionChangeStream } from './collectionChangeStream.ts'
import type { ChangeStreamHandle, WatchableCollection } from './collectionChangeStream.ts'
import type { Publisher } from './pusher.ts'

export type { ChangeStreamLike } from './collectionChangeStream.ts'

export const POSTS_CHANNEL = 'posts'
export const INSERTED_EVENT = 'inserted'
export const UPDATED_EVENT = 'updated'

export type PostsCollection = WatchableCollection
export type PostsChangeStreamHandle = ChangeStreamHandle

export interface PostsChangeStreamOptions {
  collection: PostsCollection
  publisher: Publisher
  /** Called once when the stream itself fails; the stream is closed afterwards. */
  onError: (error: unknown) => void
  /** Called when one publish fails. The stream keeps running. */
  onPublishError?: (error: unknown) => void
}

const PostDocumentSchema = z.object({
  _id: DocumentIdSchema,
  authorUid: z.string(),
  username: z.string(),
  caption: z.string(),
  mediaUrl: z.string(),
  createdAt: z.date(),
  updatedAt: z.date().optional(),
  clientRequestId: z.string().optional(),
  moderatorVerified: z.boolean().optional(),
})

function toPostPayload(fullDocument: unknown): Record<string, unknown> | undefined {
  const parsed = PostDocumentSchema.safeParse(fullDocument)
  if (!parsed.success) {
    return undefined
  }
  const doc = parsed.data
  return {
    _id: doc._id.toString(),
    authorUid: doc.authorUid,
    username: doc.username,
    caption: doc.caption,
    mediaUrl: doc.mediaUrl,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt).toISOString(),
    moderatorVerified: doc.moderatorVerified === true,
    ...(doc.clientRequestId === undefined ? {} : { clientRequestId: doc.clientRequestId }),
  }
}

/**
 * Publishes every inserted post to Pusher on `posts` / `inserted` and every updated post (for
 * example a moderator verification) on `posts` / `updated`. The payload is the full
 * document with `_id` as a string and dates as ISO strings; internal fields are not sent.
 */
export function startPostsChangeStream(options: PostsChangeStreamOptions): PostsChangeStreamHandle {
  return startCollectionChangeStream({
    ...options,
    channel: POSTS_CHANNEL,
    event: INSERTED_EVENT,
    updateEvent: UPDATED_EVENT,
    toPayload: toPostPayload,
  })
}
