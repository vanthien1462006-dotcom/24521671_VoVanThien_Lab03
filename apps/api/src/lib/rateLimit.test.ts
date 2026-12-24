import { describe, expect, it } from 'vitest'
import { createSlidingWindowLimiter, memoryWindowStore, redisWindowStore } from './rateLimit.ts'
import type { RedisMultiLike, WindowStore } from './rateLimit.ts'

const MINUTE = 60_000

/** A fake Redis client that records each MULTI and runs it on a map. */
function fakeRedis() {
  const data = new Map<string, number>()
  const ttl = new Map<string, number>()
  const transactions: string[][] = []
  return {
    data,
    ttl,
    transactions,
    client: {
      multi(): RedisMultiLike {
        const commands: Array<() => unknown> = []
        const names: string[] = []
        const chain: RedisMultiLike = {
          incr(key) {
            names.push(`INCR ${key}`)
            commands.push(() => {
              const next = (data.get(key) ?? 0) + 1
              data.set(key, next)
              return next
            })
            return chain
          },
          expire(key, seconds) {
            names.push(`EXPIRE ${key} ${seconds}`)
            commands.push(() => {
              ttl.set(key, seconds)
              return 1
            })
            return chain
          },
          get(key) {
            names.push(`GET ${key}`)
            commands.push(() => (data.has(key) ? String(data.get(key)) : null))
            return chain
          },
          exec() {
            transactions.push(names)
            return Promise.resolve(commands.map((command) => command()))
          },
        }
        return chain
      },
    },
  }
}

function suite(name: string, makeStore: (now: () => number) => WindowStore) {
  describe(`createSlidingWindowLimiter with ${name}`, () => {
    function setup(limit = 10) {
      let time = 10 * MINUTE // the start of a window
      const now = () => time
      const limiter = createSlidingWindowLimiter({ store: makeStore(now), limit, windowMs: MINUTE, now })
      return {
        limiter,
        advance(ms: number) {
          time += ms
        },
      }
    }

    it('allows up to the limit in one window, then refuses with a Retry-After to the window end', async () => {
      const { limiter, advance } = setup(10)
      advance(15_000)
      for (let i = 0; i < 10; i += 1) {
        expect((await limiter.consume('uid-1')).allowed).toBe(true)
      }
      const refused = await limiter.consume('uid-1')
      expect(refused.allowed).toBe(false)
      expect(refused.retryAfterSeconds).toBe(45)
    })

    it('keys the count by id', async () => {
      const { limiter } = setup(1)
      expect((await limiter.consume('uid-1')).allowed).toBe(true)
      expect((await limiter.consume('uid-2')).allowed).toBe(true)
      expect((await limiter.consume('uid-1')).allowed).toBe(false)
    })

    it('weights the previous window by how much of it still overlaps', async () => {
      const { limiter, advance } = setup(10)
      for (let i = 0; i < 10; i += 1) await limiter.consume('uid-1')
      // A quarter into the next window, 75% of the previous 10 still count: 7.5 + 1 = 8.5.
      advance(MINUTE + 15_000)
      const first = await limiter.consume('uid-1')
      expect(first.allowed).toBe(true)
      expect(first.count).toBeCloseTo(8.5)
      expect((await limiter.consume('uid-1')).count).toBeCloseTo(9.5)
      expect((await limiter.consume('uid-1')).allowed).toBe(false)
    })

    it('forgets windows older than the previous one', async () => {
      const { limiter, advance } = setup(10)
      for (let i = 0; i < 10; i += 1) await limiter.consume('uid-1')
      advance(2 * MINUTE)
      expect((await limiter.consume('uid-1')).count).toBe(1)
    })
  })
}

suite('the in-memory store', (now) => memoryWindowStore(now))
suite('the Redis store', () => redisWindowStore(fakeRedis().client))

describe('redisWindowStore', () => {
  it('sends INCR and EXPIRE on the current key and GET on the previous one in one MULTI per request', async () => {
    const redis = fakeRedis()
    const store = redisWindowStore(redis.client)
    await store.hit('rl:sign:uid-1:11', 'rl:sign:uid-1:10', 120)
    await store.hit('rl:sign:uid-1:11', 'rl:sign:uid-1:10', 120)
    expect(redis.transactions).toEqual([
      ['INCR rl:sign:uid-1:11', 'EXPIRE rl:sign:uid-1:11 120', 'GET rl:sign:uid-1:10'],
      ['INCR rl:sign:uid-1:11', 'EXPIRE rl:sign:uid-1:11 120', 'GET rl:sign:uid-1:10'],
    ])
    expect(redis.ttl.get('rl:sign:uid-1:11')).toBe(120)
  })

  it('rejects a reply it cannot read', async () => {
    const broken = {
      multi(): RedisMultiLike {
        const chain: RedisMultiLike = {
          incr: () => chain,
          expire: () => chain,
          get: () => chain,
          exec: () => Promise.resolve(['not a number', 1, null]),
        }
        return chain
      },
    }
    await expect(redisWindowStore(broken).hit('a', 'b', 120)).rejects.toThrow()
  })
})
