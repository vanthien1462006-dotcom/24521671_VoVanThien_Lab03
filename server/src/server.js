import mongoose from 'mongoose'
import { createApp } from './app.js'

const { MONGODB_URI } = process.env
if (!MONGODB_URI) throw new Error('MONGODB_URI must be set in the server environment')

await mongoose.connect(MONGODB_URI)
const server = createApp().listen(Number(process.env.PORT) || 3001)

async function shutdown() {
  server.close(async () => {
    await mongoose.disconnect()
    process.exit(0)
  })
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
