import Pusher from 'pusher'
import * as z from 'zod/v4'

/** The one capability the change-stream publisher needs. Tests inject a fake. */
export interface Publisher {
  trigger(channel: string, event: string, data: unknown): Promise<unknown>
}

const PusherEnvSchema = z.object({
  PUSHER_APP_ID: z.string().min(1),
  PUSHER_KEY: z.string().min(1),
  PUSHER_SECRET: z.string().min(1),
  PUSHER_CLUSTER: z.string().min(1),
})

const NAMES = Object.keys(PusherEnvSchema.shape)

/**
 * Builds a Pusher publisher from the server environment. Returns undefined when
 * no Pusher variable is set (realtime off) and throws, listing names only, when
 * the configuration is partial or invalid.
 */
export function createPusherPublisher(env: Record<string, string | undefined>): Publisher | undefined {
  const present = NAMES.filter((name) => env[name] !== undefined && env[name] !== '')
  if (present.length === 0) {
    return undefined
  }
  const parsed = PusherEnvSchema.safeParse(env)
  if (!parsed.success) {
    const missing = NAMES.filter((name) => !present.includes(name))
    throw new Error(`Incomplete Pusher configuration. Missing: ${missing.join(', ')}`)
  }
  const client = new Pusher({
    appId: parsed.data.PUSHER_APP_ID,
    key: parsed.data.PUSHER_KEY,
    secret: parsed.data.PUSHER_SECRET,
    cluster: parsed.data.PUSHER_CLUSTER,
    useTLS: true,
  })
  return {
    trigger: (channel, event, data) => client.trigger(channel, event, data),
  }
}
