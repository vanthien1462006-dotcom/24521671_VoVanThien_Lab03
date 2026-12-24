import { afterEach, describe, expect, it, vi } from 'vitest'
import { HEAD_BYTES_LIMIT, ReadHeadBytesError, readHeadBytes } from './readHeadBytes.ts'
import type { FetchLike } from './readHeadBytes.ts'

const CLOUD = 'sample-cloud'
const URL_OK = 'https://res.cloudinary.com/sample-cloud/image/upload/v1/evidence-feed/a.jpg'

interface StreamProbe {
  body: ReadableStream<Uint8Array>
  /** Bytes the consumer has pulled out of the stream. */
  pulled: () => number
  cancelled: () => boolean
}

/** A body that hands out one chunk per pull, so the test can count what was read. */
function chunkedBody(chunks: Uint8Array[]): StreamProbe {
  let index = 0
  let pulled = 0
  let cancelled = false
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        const chunk = chunks[index]
        index += 1
        if (chunk === undefined) {
          controller.close()
          return
        }
        pulled += chunk.length
        controller.enqueue(chunk)
      },
      cancel() {
        cancelled = true
      },
    },
    { highWaterMark: 0 },
  )
  return { body, pulled: () => pulled, cancelled: () => cancelled }
}

function okFetch(body: ReadableStream<Uint8Array> | null, status = 200) {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  const fetch = vi.fn<FetchLike>((url, init) => {
    calls.push({ url: String(url), init })
    return Promise.resolve(new Response(body, { status }))
  })
  return { fetch, calls }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('readHeadBytes', () => {
  it('reads at most 16 bytes, then cancels the body and aborts the request', async () => {
    const big = new Uint8Array(4096).fill(0xab)
    big.set([0xff, 0xd8, 0xff, 0xe0])
    const probe = chunkedBody([big.subarray(0, 10), big.subarray(10, 20), big.subarray(20, 4096)])
    const { fetch, calls } = okFetch(probe.body)

    const head = await readHeadBytes(URL_OK, { fetch, cloudName: CLOUD })

    expect(HEAD_BYTES_LIMIT).toBe(16)
    expect(head.length).toBe(16)
    expect([...head.subarray(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe0])
    expect(probe.pulled()).toBe(20)
    expect(probe.cancelled()).toBe(true)
    const init = calls[0]?.init
    expect(init?.signal?.aborted).toBe(true)
    expect(init?.redirect).toBe('error')
    expect(new Headers(init?.headers).get('range')).toBe('bytes=0-15')
  })

  it('returns fewer bytes when the body is shorter than the limit', async () => {
    const probe = chunkedBody([Uint8Array.from([0x4d, 0x5a])])
    const { fetch } = okFetch(probe.body)
    expect([...(await readHeadBytes(URL_OK, { fetch, cloudName: CLOUD }))]).toEqual([0x4d, 0x5a])
  })

  it('accepts a 206 partial answer', async () => {
    const { fetch } = okFetch(chunkedBody([new Uint8Array(16)]).body, 206)
    expect((await readHeadBytes(URL_OK, { fetch, cloudName: CLOUD })).length).toBe(16)
  })

  it.each([
    ['another host', 'https://evil.example.com/sample-cloud/a.jpg'],
    ['another cloud', 'https://res.cloudinary.com/other-cloud/image/upload/a.jpg'],
    ['plain http', 'http://res.cloudinary.com/sample-cloud/image/upload/a.jpg'],
    ['a port', 'https://res.cloudinary.com:8443/sample-cloud/image/upload/a.jpg'],
    ['credentials', 'https://user:pw@res.cloudinary.com/sample-cloud/image/upload/a.jpg'],
    ['a loopback address', 'http://127.0.0.1:3001/api/health'],
    ['not a URL', 'not a url'],
  ])('never fetches %s', async (_label, url) => {
    const { fetch } = okFetch(null)
    await expect(readHeadBytes(url, { fetch, cloudName: CLOUD })).rejects.toMatchObject({ reason: 'url' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects a non-2xx answer', async () => {
    const { fetch } = okFetch(chunkedBody([new Uint8Array(16)]).body, 404)
    await expect(readHeadBytes(URL_OK, { fetch, cloudName: CLOUD })).rejects.toMatchObject({ reason: 'status' })
  })

  it('rejects an answer without a body', async () => {
    const { fetch } = okFetch(null)
    await expect(readHeadBytes(URL_OK, { fetch, cloudName: CLOUD })).rejects.toMatchObject({ reason: 'status' })
  })

  it('aborts and rejects with reason timeout when the server stalls', async () => {
    vi.useFakeTimers()
    let seenSignal: AbortSignal | undefined
    const fetch = vi.fn<FetchLike>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          seenSignal = init?.signal ?? undefined
          seenSignal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
        }),
    )
    const pending = readHeadBytes(URL_OK, { fetch, cloudName: CLOUD, timeoutMs: 3000 })
    const assertion = expect(pending).rejects.toMatchObject({ reason: 'timeout' })
    await vi.advanceTimersByTimeAsync(2999)
    expect(seenSignal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await assertion
    expect(seenSignal?.aborted).toBe(true)
  })

  it('times out while the body stalls after the headers', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn<FetchLike>((_url, init) => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(Uint8Array.from([0xff, 0xd8]))
          init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')))
        },
      })
      return Promise.resolve(new Response(body))
    })
    const pending = readHeadBytes(URL_OK, { fetch, cloudName: CLOUD, timeoutMs: 3000 })
    const assertion = expect(pending).rejects.toMatchObject({ reason: 'timeout' })
    await vi.advanceTimersByTimeAsync(3000)
    await assertion
  })

  it('reports a network failure as reason network and keeps the cause out of the message', async () => {
    const fetch = vi.fn<FetchLike>(() => Promise.reject(new TypeError('getaddrinfo ENOTFOUND secret-host')))
    const error = await readHeadBytes(URL_OK, { fetch, cloudName: CLOUD }).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ReadHeadBytesError)
    expect((error as ReadHeadBytesError).reason).toBe('network')
    expect((error as Error).message).not.toContain('secret-host')
  })
})
