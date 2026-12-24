import { Router } from 'express'
import type { RequestHandler } from 'express'
import { createIdempotently } from '../lib/idempotency.ts'
import { detectImageType } from '../lib/imageSignature.ts'
import { ReadHeadBytesError, readHeadBytes } from '../lib/readHeadBytes.ts'
import type { FetchLike } from '../lib/readHeadBytes.ts'
import { createPostSchema } from '../lib/mediaSchemas.ts'
import { PostModel } from '../models/Post.ts'

export const FEED_PAGE_SIZE = 20

export interface NewPost {
  authorUid: string
  username: string
  caption: string
  mediaUrl: string
  clientRequestId?: string
}

export interface PostRecord extends NewPost {
  /** Absent on records made before Bonus 2; read as false. */
  moderatorVerified?: boolean
  _id: { toString(): string }
  createdAt: Date
  updatedAt: Date
}

/** The storage the routes need. Tests inject a fake; production uses the Mongoose model. */
export interface PostsRepository {
  /** May reject with a MongoDB duplicate-key error (code 11000) when the clientRequestId is taken. */
  create(input: NewPost): Promise<PostRecord>
  listNewest(limit: number): Promise<PostRecord[]>
  findByClientRequestId(clientRequestId: string): Promise<PostRecord | null>
}

interface StoredPost {
  _id: { toString(): string }
  authorUid: string
  username: string
  caption: string
  mediaUrl: string
  clientRequestId?: string | null
  moderatorVerified?: boolean | null
  createdAt: Date
  updatedAt: Date
}

function toRecord(doc: StoredPost): PostRecord {
  return {
    _id: doc._id,
    authorUid: doc.authorUid,
    username: doc.username,
    caption: doc.caption,
    mediaUrl: doc.mediaUrl,
    ...(typeof doc.clientRequestId === 'string' ? { clientRequestId: doc.clientRequestId } : {}),
    moderatorVerified: doc.moderatorVerified === true,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }
}

export function createMongoPostsRepository(model: typeof PostModel = PostModel): PostsRepository {
  return {
    async create(input) {
      const doc = await model.create({
        authorUid: input.authorUid,
        username: input.username,
        caption: input.caption,
        mediaUrl: input.mediaUrl,
        ...(input.clientRequestId === undefined ? {} : { clientRequestId: input.clientRequestId }),
      })
      return toRecord(doc)
    },
    async listNewest(limit) {
      const docs = await model.find().sort({ createdAt: -1 }).limit(limit).lean()
      return docs.map(toRecord)
    },
    async findByClientRequestId(clientRequestId) {
      const doc = await model.findOne({ clientRequestId }).lean()
      return doc ? toRecord(doc) : null
    },
  }
}

function serialize(post: PostRecord) {
  return {
    _id: post._id.toString(),
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    moderatorVerified: post.moderatorVerified === true,
    ...(post.clientRequestId === undefined ? {} : { clientRequestId: post.clientRequestId }),
  }
}

export interface PostsRouterOptions {
  verifyToken: RequestHandler
  /** The Cloudinary cloud whose URLs are accepted as media. */
  cloudName: string
  repository: PostsRepository
  /** Reads the first 16 bytes of the posted Cloudinary file (D34). Production passes the global fetch. */
  fetchMedia: FetchLike
}

export function createPostsRouter({ verifyToken, cloudName, repository, fetchMedia }: PostsRouterOptions): Router {
  const router = Router()
  const createSchema = createPostSchema(cloudName)

  router.get('/api/v2/posts', async (_req, res) => {
    const posts = await repository.listNewest(FEED_PAGE_SIZE)
    res.json(posts.slice(0, FEED_PAGE_SIZE).map(serialize))
  })

  router.post('/api/v2/posts', verifyToken, async (req, res) => {
    const input = createSchema.parse(req.body)
    const user = req.user
    // Identity comes only from the verified token, never from the body.
    if (!user || !user.name) {
      res.status(400).json({ error: 'Invalid request' })
      return
    }
    const username = user.name
    // The browser uploaded straight to Cloudinary, so the API checks the file's own first bytes
    // here; a type the client claimed is never trusted (D34). Unreadable bytes refuse the post (D42).
    let head: Uint8Array
    try {
      head = await readHeadBytes(input.mediaUrl, { fetch: fetchMedia, cloudName })
    } catch (error) {
      if (error instanceof ReadHeadBytesError) {
        console.error(`Media sniff failed: ${error.reason}`)
        res.status(502).json({ error: 'Media could not be checked' })
        return
      }
      throw error
    }
    if (detectImageType(head) === null) {
      res.status(400).json({ error: 'Media is not a JPEG, PNG or WebP image' })
      return
    }
    const { clientRequestId } = input
    const outcome = await createIdempotently({
      clientRequestId,
      ownerUid: user.uid,
      ownerOf: (post: PostRecord) => post.authorUid,
      find: (id) => repository.findByClientRequestId(id),
      create: () =>
        repository.create({
          authorUid: user.uid,
          username,
          caption: input.caption,
          mediaUrl: input.mediaUrl,
          ...(clientRequestId === undefined ? {} : { clientRequestId }),
        }),
    })
    if (outcome.status === 409) {
      res.status(409).json({ error: 'Request id already used' })
      return
    }
    res.status(outcome.status).json(serialize(outcome.record))
  })

  return router
}
