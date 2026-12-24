import { describe, expect, it } from 'vitest'
import { parseApiEnv } from './env.ts'

const required = {
  CLIENT_ORIGINS: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/example',
  CLOUDINARY_CLOUD_NAME: 'sample-cloud',
  CLOUDINARY_API_KEY: 'sample-key',
  CLOUDINARY_API_SECRET: 'sample-secret-value',
}

describe('parseApiEnv', () => {
  it('returns typed config with defaults', () => {
    const config = parseApiEnv(required)
    expect(config.port).toBe(3001)
    expect(config.clientOrigins).toEqual(['http://localhost:5173'])
    expect(config.mongodbUri).toBe(required.MONGODB_URI)
    expect(config.trustProxy).toBeUndefined()
    expect(config.pusher).toBeUndefined()
    expect(config.databaseUrl).toBeUndefined()
    expect(config.redisUrl).toBeUndefined()
    expect(config.signRateLimitPerMinute).toBe(10)
    expect(config.cloudinary).toEqual({
      cloudName: 'sample-cloud',
      apiKey: 'sample-key',
      apiSecret: 'sample-secret-value',
      uploadFolder: 'evidence-feed',
    })
  })

  it('reads PORT, TRUST_PROXY and CLOUDINARY_UPLOAD_FOLDER', () => {
    const config = parseApiEnv({
      ...required,
      PORT: '4000',
      TRUST_PROXY: '1',
      CLOUDINARY_UPLOAD_FOLDER: 'custom-folder',
    })
    expect(config.port).toBe(4000)
    expect(config.trustProxy).toBe(1)
    expect(config.cloudinary.uploadFolder).toBe('custom-folder')
  })

  it('ignores a TRUST_PROXY that is not a non-negative integer', () => {
    for (const value of ['', 'true', '-1', '1.5', 'abc']) {
      expect(parseApiEnv({ ...required, TRUST_PROXY: value }).trustProxy, value).toBeUndefined()
    }
    expect(parseApiEnv({ ...required, TRUST_PROXY: '0' }).trustProxy).toBe(0)
  })

  it('falls back to the default port for an invalid PORT', () => {
    expect(parseApiEnv({ ...required, PORT: 'abc' }).port).toBe(3001)
    expect(parseApiEnv({ ...required, PORT: '0' }).port).toBe(3001)
  })

  it('throws an error listing every missing name', () => {
    expect(() => parseApiEnv({})).toThrowError(
      /CLIENT_ORIGINS.*MONGODB_URI.*CLOUDINARY_CLOUD_NAME.*CLOUDINARY_API_KEY.*CLOUDINARY_API_SECRET/s,
    )
  })

  it('never puts a value in the error message', () => {
    try {
      parseApiEnv({ ...required, MONGODB_URI: '', CLOUDINARY_API_SECRET: 'LEAK-ME-12345', CLIENT_ORIGINS: 'not-a-url' })
      expect.unreachable('should have thrown')
    } catch (error) {
      const message = (error as Error).message
      expect(message).toContain('MONGODB_URI')
      expect(message).toContain('CLIENT_ORIGINS')
      expect(message).not.toContain('LEAK-ME-12345')
      expect(message).not.toContain('not-a-url')
    }
  })

  it('parses a comma-separated CLIENT_ORIGINS list, trimming spaces and dropping duplicates', () => {
    const config = parseApiEnv({
      ...required,
      CLIENT_ORIGINS: 'https://lab6.example.com, http://localhost:5173,http://127.0.0.1:4173 ,https://lab6.example.com',
    })
    expect(config.clientOrigins).toEqual(['https://lab6.example.com', 'http://localhost:5173', 'http://127.0.0.1:4173'])
  })

  it('accepts the IPv6 loopback over http', () => {
    expect(parseApiEnv({ ...required, CLIENT_ORIGINS: 'http://[::1]:5173' }).clientOrigins).toEqual(['http://[::1]:5173'])
  })

  it.each([
    ['a trailing slash', 'http://localhost:5173/'],
    ['a path', 'http://localhost:5173/app'],
    ['a query', 'https://lab6.example.com?x=1'],
    ['a wildcard', '*'],
    ['a wildcard host', 'https://*.example.com'],
    ['plain http to a public host', 'http://lab6.example.com'],
    ['another scheme', 'ftp://lab6.example.com'],
    ['credentials', 'https://user:pw@lab6.example.com'],
    ['an empty entry', 'https://lab6.example.com,,http://localhost:5173'],
    ['an empty list', ''],
    ['an upper-case host', 'https://LAB6.example.com'],
  ])('rejects CLIENT_ORIGINS with %s', (_label, value) => {
    expect(() => parseApiEnv({ ...required, CLIENT_ORIGINS: value })).toThrowError(/CLIENT_ORIGINS/)
  })

  it('no longer reads CLIENT_ORIGIN', () => {
    expect(() => parseApiEnv({ ...required, CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: 'http://localhost:5173' })).toThrowError(
      /CLIENT_ORIGINS/,
    )
  })

  it('reads a complete Pusher configuration and rejects a partial one', () => {
    const pusher = {
      PUSHER_APP_ID: '1',
      PUSHER_KEY: 'k',
      PUSHER_SECRET: 's',
      PUSHER_CLUSTER: 'c',
    }
    expect(parseApiEnv({ ...required, ...pusher }).pusher).toEqual({ appId: '1', key: 'k', secret: 's', cluster: 'c' })
    expect(() => parseApiEnv({ ...required, PUSHER_KEY: 'k' })).toThrowError(/PUSHER_APP_ID/)
  })

  it('reads DATABASE_URL, REDIS_URL and SIGN_RATE_LIMIT_PER_MINUTE (Bonus 2)', () => {
    const config = parseApiEnv({
      ...required,
      DATABASE_URL: 'postgresql://user:pw@127.0.0.1:5432/lab6',
      REDIS_URL: 'redis://127.0.0.1:6379',
      SIGN_RATE_LIMIT_PER_MINUTE: '25',
    })
    expect(config.databaseUrl).toBe('postgresql://user:pw@127.0.0.1:5432/lab6')
    expect(config.redisUrl).toBe('redis://127.0.0.1:6379')
    expect(config.signRateLimitPerMinute).toBe(25)
    expect(parseApiEnv({ ...required, DATABASE_URL: '', REDIS_URL: '' }).databaseUrl).toBeUndefined()
  })

  it('rejects a non-postgres DATABASE_URL, a non-redis REDIS_URL and a bad limit, naming them without values', () => {
    for (const [name, value] of [
      ['DATABASE_URL', 'mysql://user:topsecret@host/db'],
      ['REDIS_URL', 'https://topsecret.example'],
      ['SIGN_RATE_LIMIT_PER_MINUTE', '0'],
      ['SIGN_RATE_LIMIT_PER_MINUTE', 'ten'],
    ] as const) {
      let message = ''
      try {
        parseApiEnv({ ...required, [name]: value })
      } catch (error) {
        message = error instanceof Error ? error.message : ''
      }
      expect(message, `${name}=${value}`).toContain(name)
      expect(message).not.toContain('topsecret')
    }
  })
})
