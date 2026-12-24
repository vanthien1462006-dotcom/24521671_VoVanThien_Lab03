import { describe, expect, it } from 'vitest'
import { buildCspPolicy, cspMetaPlugin } from './cspPolicy.ts'

function directives(policy: string): Map<string, string[]> {
  const map = new Map<string, string[]>()
  for (const part of policy.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/)
    if (name) {
      map.set(name, values)
    }
  }
  return map
}

const FIREBASE = ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com']

describe('buildCspPolicy', () => {
  it('builds the minimal policy from an empty public env', () => {
    const policy = directives(buildCspPolicy({}))
    expect(policy.get('default-src')).toEqual(["'self'"])
    expect(policy.get('script-src')).toEqual(["'self'"])
    expect(policy.get('style-src')).toEqual(["'self'"])
    expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'])
    expect(policy.get('connect-src')).toEqual(["'self'", ...FIREBASE, 'https://api.cloudinary.com'])
    expect(policy.get('object-src')).toEqual(["'none'"])
    expect(policy.get('base-uri')).toEqual(["'none'"])
    expect(policy.get('form-action')).toEqual(["'self'"])
    // Ignored by browsers inside <meta>; the API sends it as a header instead.
    expect(policy.has('frame-ancestors')).toBe(false)
  })

  it('adds the API, Pusher and Sentry origins derived from the env', () => {
    const policy = directives(
      buildCspPolicy({
        VITE_API_BASE_URL: 'https://api.lab6.example.com/base',
        VITE_PUSHER_KEY: 'public-key',
        VITE_PUSHER_CLUSTER: 'ap1',
        VITE_SENTRY_DSN: 'https://publickey@o123.ingest.sentry.io/456',
      }),
    )
    expect(policy.get('connect-src')).toEqual([
      "'self'",
      ...FIREBASE,
      'https://api.cloudinary.com',
      'https://api.lab6.example.com',
      'wss://ws-ap1.pusher.com',
      'https://sockjs-ap1.pusher.com',
      'https://o123.ingest.sentry.io',
    ])
    expect(policy.get('script-src')).toEqual(["'self'"])
  })

  it('never puts a DSN key, a path or a wildcard into the policy', () => {
    const text = buildCspPolicy({
      VITE_API_BASE_URL: 'https://api.lab6.example.com/base',
      VITE_SENTRY_DSN: 'https://publickey@o123.ingest.sentry.io/456',
    })
    expect(text).not.toContain('publickey')
    expect(text).not.toContain('/base')
    expect(text).not.toContain('/456')
    expect(text).not.toContain('*')
    expect(text).not.toContain('unsafe-inline')
    expect(text).not.toContain('unsafe-eval')
  })

  it('treats empty values as unset and ignores a malformed URL or cluster', () => {
    const base = buildCspPolicy({})
    expect(buildCspPolicy({ VITE_API_BASE_URL: '', VITE_PUSHER_CLUSTER: '', VITE_SENTRY_DSN: '' })).toBe(base)
    expect(buildCspPolicy({ VITE_API_BASE_URL: 'not a url', VITE_SENTRY_DSN: 'nope' })).toBe(base)
    expect(buildCspPolicy({ VITE_PUSHER_CLUSTER: 'ap1.evil.example' })).toBe(base)
    expect(buildCspPolicy({ VITE_PUSHER_CLUSTER: "ap1 'unsafe-inline'" })).toBe(base)
  })

  it('does not repeat an origin', () => {
    const policy = directives(buildCspPolicy({ VITE_API_BASE_URL: 'https://api.cloudinary.com' }))
    const connect = policy.get('connect-src') ?? []
    expect(new Set(connect).size).toBe(connect.length)
  })
})

describe('cspMetaPlugin', () => {
  it('runs only for build and prepends the meta tag to head', () => {
    const plugin = cspMetaPlugin({ VITE_PUSHER_CLUSTER: 'eu' })
    expect(plugin.apply).toBe('build')
    const hook = plugin.transformIndexHtml
    const result = hook()
    expect(result).toEqual([
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCspPolicy({ VITE_PUSHER_CLUSTER: 'eu' }) },
        injectTo: 'head-prepend',
      },
    ])
  })
})
