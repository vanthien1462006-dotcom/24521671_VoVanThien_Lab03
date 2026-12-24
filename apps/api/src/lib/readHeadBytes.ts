import { isCloudinaryUrlOf } from './mediaSchemas.ts'

/** Enough for the JPEG, PNG and WebP signatures that `detectImageType` checks. */
export const HEAD_BYTES_LIMIT = 16
export const HEAD_BYTES_TIMEOUT_MS = 3000

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export type ReadHeadBytesReason = 'url' | 'status' | 'timeout' | 'network'

/** The message never carries the URL or the underlying cause, so it is safe to log. */
export class ReadHeadBytesError extends Error {
  readonly reason: ReadHeadBytesReason

  constructor(reason: ReadHeadBytesReason) {
    super(`Could not read the first bytes of the media (${reason}).`)
    this.name = 'ReadHeadBytesError'
    this.reason = reason
  }
}

export interface ReadHeadBytesOptions {
  fetch: FetchLike
  /** Only `https://res.cloudinary.com/<cloudName>/...` is fetched (rule 21.6). */
  cloudName: string
  limit?: number
  timeoutMs?: number
}

/**
 * Reads the first bytes of a Cloudinary file without downloading it: it asks for a range, reads the
 * body stream only until `limit` bytes, then cancels the body and aborts the request (D34, D42).
 */
export async function readHeadBytes(url: string, options: ReadHeadBytesOptions): Promise<Uint8Array> {
  const limit = options.limit ?? HEAD_BYTES_LIMIT
  const timeoutMs = options.timeoutMs ?? HEAD_BYTES_TIMEOUT_MS
  if (!isCloudinaryUrlOf(options.cloudName, url)) {
    throw new ReadHeadBytesError('url')
  }

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const response = await options.fetch(url, {
      signal: controller.signal,
      redirect: 'error',
      headers: { Range: `bytes=0-${limit - 1}` },
    })
    if ((response.status !== 200 && response.status !== 206) || response.body === null) {
      throw new ReadHeadBytesError('status')
    }
    const reader = response.body.getReader()
    const head = new Uint8Array(limit)
    let filled = 0
    try {
      while (filled < limit) {
        const { done, value } = await reader.read()
        if (done) {
          break
        }
        const take = Math.min(value.length, limit - filled)
        head.set(value.subarray(0, take), filled)
        filled += take
      }
    } finally {
      // Stop the download whether the read finished, ended early or failed.
      await reader.cancel().catch(() => undefined)
    }
    return head.slice(0, filled)
  } catch (error) {
    if (error instanceof ReadHeadBytesError) {
      throw error
    }
    throw new ReadHeadBytesError(timedOut ? 'timeout' : 'network')
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
}
