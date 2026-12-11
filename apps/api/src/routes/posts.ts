import { Router } from 'express'
import type { RequestHandler } from 'express'
import { createPostSchema } from '../lib/mediaSchemas.ts'
import { PostModel } from '../models/Post.ts'

export const FEED_PAGE_SIZE = 20

export interface NewPost {
  authorUid: string
  username: string
  caption: string
  mediaUrl: string
}

export interface PostRecord extends NewPost {
  _id: { toString(): string }
  createdAt: Date
  updatedAt: Date
}

/** The storage the routes need. Tests inject a fake; production uses the Mongoose model. */
export interface PostsRepository {
  create(input: NewPost): Promise<PostRecord>
  listNewest(limit: number): Promise<PostRecord[]>
}

export function createMongoPostsRepository(model: typeof PostModel = PostModel): PostsRepository {
  return {
    async create(input) {
      const doc = await model.create({
        authorUid: input.authorUid,
        username: input.username,
        caption: input.caption,
        mediaUrl: input.mediaUrl,
      })
      return {
        _id: doc._id,
        authorUid: doc.authorUid,
        username: doc.username,
        caption: doc.caption,
        mediaUrl: doc.mediaUrl,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      }
    },
    async listNewest(limit) {
      return model.find().sort({ createdAt: -1 }).limit(limit).lean()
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
  }
}

export interface PostsRouterOptions {
  verifyToken: RequestHandler
  /** The Cloudinary cloud whose URLs are accepted as media. */
  cloudName: string
  repository: PostsRepository
}

export function createPostsRouter({ verifyToken, cloudName, repository }: PostsRouterOptions): Router {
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
    const created = await repository.create({
      authorUid: user.uid,
      username: user.name,
      caption: input.caption,
      mediaUrl: input.mediaUrl,
    })
    res.status(201).json(serialize(created))
  })

  return router
}
