import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { createApp } from './app.ts'
import { createAvatarUploader } from './lib/cloudinaryAvatar.ts'
import { connectDb } from './lib/db.ts'
import { readApiEnv } from './lib/env.ts'
import { createVerifyFirebaseToken } from './middleware/verifyFirebaseToken.ts'
import { PostModel } from './models/Post.ts'
import { startPostsChangeStream } from './realtime/postsChangeStream.ts'
import type { PostsChangeStreamHandle } from './realtime/postsChangeStream.ts'
import { createPusherPublisher } from './realtime/pusher.ts'
import { createAvatarRouter } from './routes/avatar.ts'
import { createMatchesRouter, createMongoMatchesRepository } from './routes/matches.ts'
import { createMediaRouter } from './routes/media.ts'
import { createMongoPostsRepository, createPostsRouter } from './routes/posts.ts'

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

  let stream: PostsChangeStreamHandle | undefined
  if (publisher) {
    stream = startPostsChangeStream({
      collection: { watch: (pipeline) => PostModel.watch(pipeline) },
      publisher,
      onError: (error) => {
        console.error('Change stream stopped:', error instanceof Error ? error.name : typeof error)
      },
      onPublishError: (error) => {
        console.error('Realtime publish failed:', error instanceof Error ? error.name : typeof error)
      },
    })
  } else {
    console.error('Realtime is off: no Pusher configuration.')
  }

  const app = createApp({
    clientOrigin: config.clientOrigin,
    ...(config.trustProxy !== undefined ? { trustProxy: config.trustProxy } : {}),
    registerRoutes: (instance) => {
      instance.use(createMediaRouter({ verifyToken, signing: config.cloudinary }))
      instance.use(createAvatarRouter({ verifyToken, uploadAvatar: createAvatarUploader(config.cloudinary) }))
      instance.use(
        createPostsRouter({
          verifyToken,
          cloudName: config.cloudinary.cloudName,
          repository: createMongoPostsRepository(),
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
      await stream?.stop()
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
      await db.close()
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
