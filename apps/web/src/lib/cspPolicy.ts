import type { HtmlTagDescriptor, Plugin } from 'vite'

/** The public build env from `loadEnv(mode, envDir, 'VITE_')`. Only the API, Pusher cluster and Sentry DSN are read. */
export type CspEnv = Readonly<Record<string, string | undefined>>

// Hosts and their sources are recorded in decision D43 of TASK_DECOMPOSITION.md.
const FIREBASE_AUTH_ORIGINS = ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com']
const CLOUDINARY_UPLOAD_ORIGIN = 'https://api.cloudinary.com'
const CLOUDINARY_DELIVERY_ORIGIN = 'https://res.cloudinary.com'
/** Pusher cluster codes are short lower-case words such as `mt1`, `eu` or `ap1`. */
const PUSHER_CLUSTER = /^[a-z0-9]{1,16}$/

/** The `scheme://host[:port]` of an http(s) URL, without credentials or path; undefined otherwise. */
function originOf(value: string | undefined): string | undefined {
  if (value === undefined || value === '') {
    return undefined
  }
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : undefined
  } catch {
    return undefined
  }
}

function pusherOrigins(cluster: string | undefined): string[] {
  if (cluster === undefined || !PUSHER_CLUSTER.test(cluster)) {
    return []
  }
  return [`wss://ws-${cluster}.pusher.com`, `https://sockjs-${cluster}.pusher.com`]
}

function unique(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => value !== undefined))]
}

/**
 * The production Content-Security-Policy (D33, D43). Only `'self'` and origins derived from the
 * public env are allowed; no inline script, no eval and no wildcard.
 */
export function buildCspPolicy(env: CspEnv): string {
  const connect = unique([
    "'self'",
    ...FIREBASE_AUTH_ORIGINS,
    CLOUDINARY_UPLOAD_ORIGIN,
    originOf(env.VITE_API_BASE_URL),
    ...pusherOrigins(env.VITE_PUSHER_CLUSTER),
    originOf(env.VITE_SENTRY_DSN),
  ])
  const directives: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'"]],
    ['style-src', ["'self'"]],
    ['img-src', ["'self'", 'data:', 'blob:', CLOUDINARY_DELIVERY_ORIGIN]],
    ['connect-src', connect],
    ['object-src', ["'none'"]],
    ['base-uri', ["'none'"]],
    ['form-action', ["'self'"]],
  ]
  return directives.map(([name, values]) => `${name} ${values.join(' ')}`).join('; ')
}

export type CspMetaPlugin = Plugin & { apply: 'build'; transformIndexHtml: () => HtmlTagDescriptor[] }

/**
 * Adds the policy as a `<meta http-equiv>` tag to the built `index.html` only. The dev server
 * injects inline scripts for hot reload, so it runs without the tag (D33).
 */
export function cspMetaPlugin(env: CspEnv): CspMetaPlugin {
  const tag: HtmlTagDescriptor = {
    tag: 'meta',
    attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCspPolicy(env) },
    injectTo: 'head-prepend',
  }
  return { name: 'lab6-csp-meta', apply: 'build', transformIndexHtml: () => [tag] }
}
