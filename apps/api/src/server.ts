import { createApp } from './app.ts'

const DEFAULT_PORT = 3001
const parsedPort = Number.parseInt(process.env.PORT ?? '', 10)
const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT

const server = createApp().listen(port, () => {
  console.error(`API listening on port ${port}`)
})

function shutdown(): void {
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
