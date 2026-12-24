import * as z from 'zod/v4'

const emptyToUndefined = (value: unknown): unknown => (value === '' ? undefined : value)

const required = z.string().min(1)
const optional = z.preprocess(emptyToUndefined, z.string().min(1).optional())
const apiBaseUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^https?:\/\/[^\s/]+(\/[^\s]*[^\s/])?$/, 'must be an http(s) origin without a trailing slash')
    .optional(),
)

const DEFAULT_TRACES_SAMPLE_RATE = 0.1
const sampleRate = z.preprocess(
  emptyToUndefined,
  z.coerce.number().min(0).max(1).optional(),
)

const PublicEnvSchema = z
  .object({
    VITE_API_BASE_URL: apiBaseUrl,
    VITE_FIREBASE_API_KEY: required,
    VITE_FIREBASE_AUTH_DOMAIN: required,
    VITE_FIREBASE_PROJECT_ID: required,
    VITE_FIREBASE_APP_ID: required,
    VITE_PUSHER_KEY: optional,
    VITE_PUSHER_CLUSTER: optional,
    VITE_SENTRY_DSN: optional,
    VITE_SENTRY_TRACES_SAMPLE_RATE: sampleRate,
  })
  .superRefine((env, ctx) => {
    if (env.VITE_PUSHER_KEY !== undefined && env.VITE_PUSHER_CLUSTER === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['VITE_PUSHER_CLUSTER'],
        message: 'is required when VITE_PUSHER_KEY is set',
      })
    }
  })

export interface PublicConfig {
  apiBaseUrl: string
  firebase: {
    apiKey: string
    authDomain: string
    projectId: string
    appId: string
  }
  pusher: { key: string; cluster: string } | undefined
  sentryDsn: string | undefined
  /** Share of page loads that send a performance trace, 0 to 1. Defaults to 0.1. */
  sentryTracesSampleRate: number
}

/**
 * Parses a record of public build-time values. The error lists variable names
 * only, never values, so a bad secret-like value cannot leak into logs.
 */
export function parseEnv(record: Record<string, unknown>): PublicConfig {
  const result = PublicEnvSchema.safeParse(record)
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? 'environment')))]
    throw new Error(`Invalid public environment. Check these names: ${names.join(', ')}`)
  }
  const env = result.data
  return {
    apiBaseUrl: env.VITE_API_BASE_URL ?? '',
    firebase: {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    },
    pusher:
      env.VITE_PUSHER_KEY !== undefined && env.VITE_PUSHER_CLUSTER !== undefined
        ? { key: env.VITE_PUSHER_KEY, cluster: env.VITE_PUSHER_CLUSTER }
        : undefined,
    sentryDsn: env.VITE_SENTRY_DSN,
    sentryTracesSampleRate: env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? DEFAULT_TRACES_SAMPLE_RATE,
  }
}

/** The only place that touches `import.meta.env`. */
export function readEnv(): PublicConfig {
  return parseEnv(import.meta.env)
}
