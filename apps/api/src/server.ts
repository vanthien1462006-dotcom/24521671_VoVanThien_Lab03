import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { createApp } from './app.ts'
import { createAvatarUploader } from './lib/cloudinaryAvatar.ts'
import { connectDb } from './lib/db.ts'
import { readApiEnv } from './lib/env.ts'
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
      await Promise.all(streams.map((stream) => stream.stop()))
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
