import mongoose from 'mongoose'
import { createApp } from './app.js'
import { startMessageChangeStream } from './realtime/changeStream.js'
import { createPusherServer, hasPusherServerConfig } from './realtime/pusher.js'

const { MONGODB_URI } = process.env
if (!MONGODB_URI) throw new Error('MONGODB_URI must be set in the server environment')

await mongoose.connect(MONGODB_URI)
const server = createApp().listen(Number(process.env.PORT) || 3001)
const stopChangeStream = hasPusherServerConfig() ? startMessageChangeStream({ pusher: createPusherServer(), onError: (error) => console.error('Change Stream error', error) }) : null
if (!stopChangeStream) console.warn('Pusher is not configured; realtime chat publishing is disabled')

async function shutdown() {
  await stopChangeStream?.()
  server.close(async () => {
    await mongoose.disconnect()
    process.exit(0)
  })
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
