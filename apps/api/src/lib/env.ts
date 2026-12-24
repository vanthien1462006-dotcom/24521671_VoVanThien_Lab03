import * as z from 'zod/v4'

const DEFAULT_PORT = 3001
const DEFAULT_UPLOAD_FOLDER = 'evidence-feed'
const DEFAULT_SIGN_RATE_LIMIT = 10

const required = z.string().min(1)
const emptyToUndefined = (value: unknown): unknown => (value === '' ? undefined : value)
const optional = z.preprocess(emptyToUndefined, z.string().min(1).optional())

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** True for an exact origin: `https:` anywhere or `http:` on loopback, no path, no trailing slash, no wildcard. */
function isAllowedOrigin(entry: string): boolean {
  if (entry.includes('*')) {
    return false
  }
  let url: URL
  try {
    url = new URL(entry)
  } catch {
    return false
  }
  // URL.origin drops a path, query, credentials and a trailing slash, and lower-cases the host,
  // so an entry that differs from its own origin carried one of them.
  if (url.origin !== entry) {
    return false
  }
  return url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname))
}

const ClientOrigins = z
  .string()
  .transform((value) => value.split(',').map((entry) => entry.trim()))
  .refine((entries) => entries.every(isAllowedOrigin), {
    message: 'must list https: or loopback http: origins without a path, trailing slash or wildcard',
  })
  .transform((entries) => [...new Set(entries)])

const ApiEnvSchema = z
  .object({
    PORT: optional,
    CLIENT_ORIGINS: ClientOrigins,
    TRUST_PROXY: optional,
    MONGODB_URI: required,
    PUSHER_APP_ID: optional,
    PUSHER_KEY: optional,
    PUSHER_SECRET: optional,
    PUSHER_CLUSTER: optional,
    CLOUDINARY_CLOUD_NAME: required,
    CLOUDINARY_API_KEY: required,
    CLOUDINARY_API_SECRET: required,
    CLOUDINARY_UPLOAD_FOLDER: optional,
    // Bonus 2. Without DATABASE_URL moderation answers 503; without REDIS_URL the limiter is in memory.
    DATABASE_URL: z.preprocess(emptyToUndefined, z.string().regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// URL').optional()),
    REDIS_URL: z.preprocess(emptyToUndefined, z.string().regex(/^rediss?:\/\//, 'must be a redis:// or rediss:// URL').optional()),
    SIGN_RATE_LIMIT_PER_MINUTE: z.preprocess(
      emptyToUndefined,
      z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(1000)).optional(),
    ),
  })
  .superRefine((env, ctx) => {
    const names = ['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'] as const
    const set = names.filter((name) => env[name] !== undefined)
    if (set.length > 0 && set.length < names.length) {
      for (const name of names) {
        if (env[name] === undefined) {
          ctx.addIssue({ code: 'custom', path: [name], message: 'is required when another PUSHER_* name is set' })
        }
      }
    }
  })

export interface ApiConfig {
  port: number
  /** Exact browser origins CORS allows. Never empty and never a wildcard. */
  clientOrigins: readonly string[]
  /** Number of reverse proxies in front of the API; undefined when not configured. */
  trustProxy: number | undefined
  mongodbUri: string
  pusher: { appId: string; key: string; secret: string; cluster: string } | undefined
  cloudinary: { cloudName: string; apiKey: string; apiSecret: string; uploadFolder: string }
  databaseUrl: string | undefined
  redisUrl: string | undefined
  signRateLimitPerMinute: number
}

function parsePort(value: string | undefined): number {
  if (value === undefined || !/^\d+$/.test(value)) {
    return DEFAULT_PORT
  }
  const port = Number.parseInt(value, 10)
  return port > 0 && port < 65536 ? port : DEFAULT_PORT
}

function parseTrustProxy(value: string | undefined): number | undefined {
  return value !== undefined && /^\d+$/.test(value) ? Number.parseInt(value, 10) : undefined
}

/**
 * Parses the server environment. The error lists variable names only, never values.
 */
export function parseApiEnv(record: Record<string, string | undefined>): ApiConfig {
  const result = ApiEnvSchema.safeParse(record)
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? 'environment')))]
    throw new Error(`Invalid API environment. Check these names: ${names.join(', ')}`)
  }
  const env = result.data
  const { PUSHER_APP_ID: appId, PUSHER_KEY: key, PUSHER_SECRET: secret, PUSHER_CLUSTER: cluster } = env

  return {
    port: parsePort(env.PORT),
    clientOrigins: env.CLIENT_ORIGINS,
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    mongodbUri: env.MONGODB_URI,
    pusher:
      appId !== undefined && key !== undefined && secret !== undefined && cluster !== undefined
        ? { appId, key, secret, cluster }
        : undefined,
    cloudinary: {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
      uploadFolder: env.CLOUDINARY_UPLOAD_FOLDER ?? DEFAULT_UPLOAD_FOLDER,
    },
    databaseUrl: env.DATABASE_URL,
    redisUrl: env.REDIS_URL,
    signRateLimitPerMinute: env.SIGN_RATE_LIMIT_PER_MINUTE ?? DEFAULT_SIGN_RATE_LIMIT,
  }
}

/** The only place that reads `process.env`. */
export function readApiEnv(): ApiConfig {
  return parseApiEnv(process.env)
}
