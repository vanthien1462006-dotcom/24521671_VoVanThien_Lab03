import { describe, expect, it } from 'vitest'
import { parseEnv } from './env.ts'

const required = {
  VITE_FIREBASE_API_KEY: 'test-api-key-value',
  VITE_FIREBASE_AUTH_DOMAIN: 'example.invalid',
  VITE_FIREBASE_PROJECT_ID: 'example-project',
  VITE_FIREBASE_APP_ID: 'example-app-id',
}

describe('parseEnv', () => {
  it('returns a typed config from the required names', () => {
    const config = parseEnv(required)
    expect(config.firebase).toEqual({
      apiKey: 'test-api-key-value',
      authDomain: 'example.invalid',
      projectId: 'example-project',
      appId: 'example-app-id',
    })
    expect(config.apiBaseUrl).toBe('')
    expect(config.pusher).toBeUndefined()
    expect(config.sentryDsn).toBeUndefined()
  })

  it('treats empty optional values as absent', () => {
    const config = parseEnv({
      ...required,
      VITE_PUSHER_KEY: '',
      VITE_PUSHER_CLUSTER: '',
      VITE_SENTRY_DSN: '',
      VITE_API_BASE_URL: '',
    })
    expect(config.pusher).toBeUndefined()
    expect(config.sentryDsn).toBeUndefined()
    expect(config.apiBaseUrl).toBe('')
  })

  it('reads the optional Pusher, Sentry and API values when present', () => {
    const config = parseEnv({
      ...required,
      VITE_PUSHER_KEY: 'pusher-key',
      VITE_PUSHER_CLUSTER: 'ap1',
      VITE_SENTRY_DSN: 'https://public@example.invalid/1',
      VITE_API_BASE_URL: 'https://api.example.invalid',
    })
    expect(config.pusher).toEqual({ key: 'pusher-key', cluster: 'ap1' })
    expect(config.sentryDsn).toBe('https://public@example.invalid/1')
    expect(config.apiBaseUrl).toBe('https://api.example.invalid')
  })

  it('throws an error that lists every missing name', () => {
    expect(() => parseEnv({})).toThrowError(
      /VITE_FIREBASE_API_KEY.*VITE_FIREBASE_AUTH_DOMAIN.*VITE_FIREBASE_PROJECT_ID.*VITE_FIREBASE_APP_ID/s,
    )
  })

  it('treats an empty required value as missing', () => {
    expect(() => parseEnv({ ...required, VITE_FIREBASE_APP_ID: '' })).toThrowError(/VITE_FIREBASE_APP_ID/)
  })

  it('never puts a value in the error message', () => {
    const secretLike = 'SECRET-VALUE-SHOULD-NOT-LEAK'
    try {
      parseEnv({ ...required, VITE_FIREBASE_API_KEY: secretLike, VITE_FIREBASE_APP_ID: '' })
      expect.unreachable('parseEnv should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(Error)
      const message = (error as Error).message
      expect(message).not.toContain(secretLike)
      expect(message).not.toContain('example-project')
    }
  })

  it('rejects an API base URL with a trailing slash or a non-http scheme', () => {
    expect(() => parseEnv({ ...required, VITE_API_BASE_URL: 'https://api.example.invalid/' })).toThrowError(
      /VITE_API_BASE_URL/,
    )
    expect(() => parseEnv({ ...required, VITE_API_BASE_URL: 'ftp://api.example.invalid' })).toThrowError(
      /VITE_API_BASE_URL/,
    )
  })

  it('requires the Pusher cluster when a Pusher key is set', () => {
    expect(() => parseEnv({ ...required, VITE_PUSHER_KEY: 'pusher-key' })).toThrowError(/VITE_PUSHER_CLUSTER/)
  })

  it('reads the Sentry traces sample rate, defaulting to 0.1', () => {
    expect(parseEnv(required).sentryTracesSampleRate).toBe(0.1)
    expect(parseEnv({ ...required, VITE_SENTRY_TRACES_SAMPLE_RATE: '' }).sentryTracesSampleRate).toBe(0.1)
    expect(parseEnv({ ...required, VITE_SENTRY_TRACES_SAMPLE_RATE: '0.25' }).sentryTracesSampleRate).toBe(0.25)
    expect(parseEnv({ ...required, VITE_SENTRY_TRACES_SAMPLE_RATE: '0' }).sentryTracesSampleRate).toBe(0)
  })

  it('rejects a traces sample rate outside 0 to 1 or not a number, naming only the variable', () => {
    for (const value of ['1.5', '-0.1', 'often']) {
      expect(() => parseEnv({ ...required, VITE_SENTRY_TRACES_SAMPLE_RATE: value }), value).toThrow(/VITE_SENTRY_TRACES_SAMPLE_RATE/)
    }
  })
})

