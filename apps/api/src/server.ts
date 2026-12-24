import { PrismaPg } from '@prisma/adapter-pg'
import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { createClient } from 'redis'
import { createApp } from './app.ts'
import { PrismaClient } from './generated/prisma/client.ts'
import { createAvatarUploader } from './lib/cloudinaryAvatar.ts'
import { connectDb } from './lib/db.ts'
import { readApiEnv } from './lib/env.ts'
import { createModerationAudit } from './lib/moderationAudit.ts'
import { createSlidingWindowLimiter, memoryWindowStore, redisWindowStore } from './lib/rateLimit.ts'
import type { RedisLike, RedisMultiLike, WindowStore } from './lib/rateLimit.ts'
import { createPrismaRbacRepository, createRbac } from './lib/rbac.ts'
import { createRateLimitSign } from './middleware/rateLimitSign.ts'
import { createVerifyFirebaseToken } from './middleware/verifyFirebaseToken.ts'
import { MatchModel } from './models/Match.ts'
import { PostModel } from './models/Post.ts'
import { MATCHDAY_CHANNEL, RESULT_RECORDED_EVENT, startCollectionChangeStream, toMatchPayload } from './realtime/collectionChangeStream.ts'
import type { ChangeStreamHandle } from './realtime/collectionChangeStream.ts'
import { startPostsChangeStream } from './realtime/postsChangeStream.ts'
import { createPusherPublisher } from './realtime/pusher.ts'
import { createAvatarRouter } from './routes/avatar.ts'
import { createMatchesRouter, createMongoMatchesRepository } from './routes/matches.ts'
import { createMediaRouter } from './routes/media.ts'
import { createModerationRouter, createMongoModerationPostsRepository } from './routes/moderation.ts'
import { createMongoPostsRepository, createPostsRouter } from './routes/posts.ts'

type RedisClient = ReturnType<typeof createClient>

/** Adapts a node-redis client to the small `MULTI` interface the limiter uses. */
function toRedisLike(client: RedisClient): RedisLike {
  return {
    multi() {
      const multi = client.multi()
      const chain: RedisMultiLike = {
        incr(key) {
          multi.incr(key)
          return chain
        },
        expire(key, seconds) {
          multi.expire(key, seconds)
          return chain
        },
        get(key) {
          multi.get(key)
          return chain
        },
        async exec() {
          return [...(await multi.exec())]
        },
      }
      return chain
    },
  }
}

const errorName = (error: unknown) => (error instanceof Error ? error.name : typeof error)

async function main(): Promise<void> {
  const config = readApiEnv()

  const db = await connectDb(config.mongodbUri)

  const firebase = initializeApp({ credential: applicationDefault() })
  const verifyToken = createVerifyFirebaseToken((token) => getAuth(firebase).verifyIdToken(token))

  const publisher = config.pusher
    ? createPusherPublisher({
        PUSHER_APP_ID: config.pusher.appId,
        PUSHER_KEY: config.pusher.key,
        PUSHER_SECRET: config.pusher.secret,
        PUSHER_CLUSTER: config.pusher.cluster,
      })
    : undefined

  // Bonus 2: PostgreSQL holds users, roles and the moderation audit log. Without it the
  // moderation and users/me routes answer 503 and everything else works (invariant 5).
  const prisma = config.databaseUrl
    ? new PrismaClient({ adapter: new PrismaPg({ connectionString: config.databaseUrl }) })
    : undefined
  if (!prisma) {
    console.error('Moderation is off: no DATABASE_URL.')
  }
  const rbac = prisma ? createRbac(createPrismaRbacRepository(prisma)) : undefined
  const audit = prisma ? createModerationAudit(prisma) : undefined

  // Redis keeps the sign rate-limit counters when REDIS_URL is set; otherwise they live in memory.
  let redis: RedisClient | undefined
  let windowStore: WindowStore
  if (config.redisUrl) {
    // Without the offline queue a command fails at once while Redis is down, and the limiter lets the request through.
    redis = createClient({ url: config.redisUrl, disableOfflineQueue: true })
    redis.on('error', (error: unknown) => {
      console.error('Redis error:', errorName(error))
    })
    redis.connect().catch((error: unknown) => {
      console.error('Redis connection failed:', errorName(error))
    })
    windowStore = redisWindowStore(toRedisLike(redis))
  } else {
    console.error('Rate limit counters are in memory: no REDIS_URL.')
    windowStore = memoryWindowStore()
  }
  const signLimiter = createRateLimitSign({
    limiter: createSlidingWindowLimiter({ store: windowStore, limit: config.signRateLimitPerMinute, windowMs: 60_000 }),
  })

  const streams: ChangeStreamHandle[] = []
  if (publisher) {
    const onError = (error: unknown) => {
      console.error('Change stream stopped:', error instanceof Error ? error.name : typeof error)
    }
    const onPublishError = (error: unknown) => {
      console.error('Realtime publish failed:', error instanceof Error ? error.name : typeof error)
    }
    streams.push(
      startPostsChangeStream({ collection: { watch: (pipeline) => PostModel.watch(pipeline) }, publisher, onError, onPublishError }),
      startCollectionChangeStream({
        collection: { watch: (pipeline) => MatchModel.watch(pipeline) },
        channel: MATCHDAY_CHANNEL,
        event: RESULT_RECORDED_EVENT,
        toPayload: toMatchPayload,
        publisher,
        onError,
        onPublishError,
      }),
    )
  } else {
    console.error('Realtime is off: no Pusher configuration.')
  }

  const app = createApp({
    clientOrigins: config.clientOrigins,
    ...(config.trustProxy !== undefined ? { trustProxy: config.trustProxy } : {}),
    registerRoutes: (instance) => {
      instance.use(createMediaRouter({ verifyToken, signing: config.cloudinary, signLimiter }))
      // Mounted before the posts router; its paths (/:id/verify, /users/me) do not overlap.
      instance.use(createModerationRouter({ verifyToken, rbac, audit, posts: createMongoModerationPostsRepository() }))
      instance.use(createAvatarRouter({ verifyToken, uploadAvatar: createAvatarUploader(config.cloudinary) }))
      instance.use(
        createPostsRouter({
          verifyToken,
          cloudName: config.cloudinary.cloudName,
          repository: createMongoPostsRepository(),
          fetchMedia: (input, init) => fetch(input, init),
        }),
      )
      instance.use(createMatchesRouter({ verifyToken, repository: createMongoMatchesRepository() }))
    },
  })

  const server = app.listen(config.port, () => {
    console.error(`API listening on port ${config.port}`)
  })

  let shuttingDown = false
  async function shutdown(): Promise<void> {
    if (shuttingDown) {
      return
    }
    shuttingDown = true
    try {
      await Promise.all(streams.map((stream) => stream.stop()))
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
      await db.close()
      await prisma?.$disconnect()
      if (redis?.isOpen) {
        await redis.close()
      }
    } catch (error) {
      console.error('Shutdown failed:', error instanceof Error ? error.name : typeof error)
      process.exitCode = 1
    }
  }

  process.once('SIGINT', () => void shutdown())
  process.once('SIGTERM', () => void shutdown())
}

/** Only our own environment error is printed in full (it lists names, never values). Driver errors can echo a connection string, so they print as a type only. */
function describeStartupError(error: unknown): string {
  if (error instanceof Error && error.message.startsWith('Invalid API environment')) {
    return error.message
  }
  return error instanceof Error ? error.name : typeof error
}

main().catch((error: unknown) => {
  console.error('API failed to start:', describeStartupError(error))
  process.exitCode = 1
})
