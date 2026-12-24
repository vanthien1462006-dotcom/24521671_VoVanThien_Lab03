/** Counts in the current and the previous fixed window for one id. */
export interface WindowCounts {
  current: number
  previous: number
}

/** Where the counters live: Redis when `REDIS_URL` is set, memory otherwise. */
export interface WindowStore {
  /** Adds one hit to `currentKey` (kept for `ttlSeconds`) and reads `previousKey`. */
  hit(currentKey: string, previousKey: string, ttlSeconds: number): Promise<WindowCounts>
}

/** The part of a node-redis `MULTI` chain the limiter uses. */
export interface RedisMultiLike {
  incr(key: string): RedisMultiLike
  expire(key: string, seconds: number): RedisMultiLike
  get(key: string): RedisMultiLike
  exec(): Promise<unknown[]>
}

export interface RedisLike {
  multi(): RedisMultiLike
}

function toCount(value: unknown): number {
  const count = typeof value === 'number' ? value : value === null ? 0 : typeof value === 'string' ? Number(value) : Number.NaN
  if (!Number.isFinite(count) || count < 0) {
    throw new Error('Unexpected rate-limit counter reply')
  }
  return count
}

/** `INCR` and `EXPIRE` on the current window and `GET` on the previous one, in one `MULTI`. */
export function redisWindowStore(client: RedisLike): WindowStore {
  return {
    async hit(currentKey, previousKey, ttlSeconds) {
      const replies = await client.multi().incr(currentKey).expire(currentKey, ttlSeconds).get(previousKey).exec()
      return { current: toCount(replies[0]), previous: toCount(replies[2]) }
    },
  }
}

/** The same counters in a `Map`, for a single API process without Redis. Expired keys are dropped on access. */
export function memoryWindowStore(now: () => number = Date.now): WindowStore {
  const counters = new Map<string, { count: number; expiresAt: number }>()
  function read(key: string): number {
    const entry = counters.get(key)
    if (entry === undefined) return 0
    if (entry.expiresAt <= now()) {
      counters.delete(key)
      return 0
    }
    return entry.count
  }
  return {
    hit(currentKey, previousKey, ttlSeconds) {
      const current = read(currentKey) + 1
      counters.set(currentKey, { count: current, expiresAt: now() + ttlSeconds * 1000 })
      return Promise.resolve({ current, previous: read(previousKey) })
    },
  }
}

export interface LimitResult {
  allowed: boolean
  /** The weighted count, this request included. */
  count: number
  /** Seconds until the current window ends; 0 when allowed. */
  retryAfterSeconds: number
}

export interface Limiter {
  consume(id: string): Promise<LimitResult>
}

export interface SlidingWindowOptions {
  store: WindowStore
  limit: number
  windowMs: number
  keyPrefix?: string
  now?: () => number
}

/**
 * Sliding-window counter: the previous fixed window counts in proportion to how much of it
 * still overlaps the last `windowMs`, plus the whole current window.
 */
export function createSlidingWindowLimiter({ store, limit, windowMs, keyPrefix = 'rl:sign', now = Date.now }: SlidingWindowOptions): Limiter {
  return {
    async consume(id) {
      const time = now()
      const window = Math.floor(time / windowMs)
      const elapsed = (time - window * windowMs) / windowMs
      const ttlSeconds = Math.ceil((2 * windowMs) / 1000)
      const { current, previous } = await store.hit(`${keyPrefix}:${id}:${window}`, `${keyPrefix}:${id}:${window - 1}`, ttlSeconds)
      const count = previous * (1 - elapsed) + current
      const allowed = count <= limit
      const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil(((window + 1) * windowMs - time) / 1000))
      return { allowed, count, retryAfterSeconds }
    },
  }
}
