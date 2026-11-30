import Pusher from 'pusher'

export function hasPusherServerConfig(env = process.env) {
  return Boolean(env.PUSHER_APP_ID && env.PUSHER_KEY && env.PUSHER_SECRET && env.PUSHER_CLUSTER)
}

export function createPusherServer(env = process.env) {
  if (!hasPusherServerConfig(env)) throw new Error('Pusher server configuration is incomplete')
  return new Pusher({
    appId: env.PUSHER_APP_ID,
    key: env.PUSHER_KEY,
    secret: env.PUSHER_SECRET,
    cluster: env.PUSHER_CLUSTER,
    useTLS: true,
  })
}
