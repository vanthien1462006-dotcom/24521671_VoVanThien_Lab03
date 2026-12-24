import { describe, expect, it, vi } from 'vitest'
import { uploadToCloudinary } from './cloudinaryUpload.ts'
import type { XhrLike } from './cloudinaryUpload.ts'

type Listener = () => void
interface ProgressLike {
  lengthComputable: boolean
  loaded: number
  total: number
}

class FakeXhr implements XhrLike {
  status = 0
  responseText = ''
  method = ''
  url = ''
  sent: FormData | undefined
  readonly headers: Array<[string, string]> = []
  readonly aborted = vi.fn()
  private readonly listeners = new Map<string, Listener[]>()
  private progressListener: ((event: ProgressLike) => void) | undefined

  readonly upload = {
    addEventListener: (_type: 'progress', listener: (event: ProgressLike) => void) => {
      this.progressListener = listener
    },
  }

  open(method: string, url: string): void {
    this.method = method
    this.url = url
  }

  setRequestHeader(name: string, value: string): void {
    this.headers.push([name, value])
  }

  send(body: FormData): void {
    this.sent = body
  }

  abort(): void {
    this.aborted()
    this.fire('abort')
  }

  addEventListener(type: 'load' | 'error' | 'abort', listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  fire(type: 'load' | 'error' | 'abort'): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener()
    }
  }

  progress(loaded: number, total: number, lengthComputable = true): void {
    this.progressListener?.({ lengthComputable, loaded, total })
  }

  respond(status: number, body: string): void {
    this.status = status
    this.responseText = body
    this.fire('load')
  }
}

const signed = {
  uploadUrl: 'https://api.cloudinary.com/v1_1/sample-cloud/image/upload',
  apiKey: 'sample-key',
  timestamp: 1765440000,
  signature: 'sig-abc',
  folder: 'evidence-feed',
}
const file = new File(['image-bytes'], 'photo.png', { type: 'image/png' })
const SECURE_URL = 'https://res.cloudinary.com/sample-cloud/image/upload/v1/evidence-feed/photo.png'

function setup(extra: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {}) {
  const xhr = new FakeXhr()
  const result = uploadToCloudinary({ file, signed, createXhr: () => xhr, ...extra })
  return { xhr, result }
}

describe('uploadToCloudinary', () => {
  it('posts the file and every signed field in one FormData', async () => {
    const { xhr, result } = setup()
    xhr.respond(200, JSON.stringify({ secure_url: SECURE_URL }))
    await result

    expect(xhr.method).toBe('POST')
    expect(xhr.url).toBe(signed.uploadUrl)
    const form = xhr.sent
    expect(form).toBeInstanceOf(FormData)
    expect(form?.get('api_key')).toBe('sample-key')
    expect(form?.get('timestamp')).toBe('1765440000')
    expect(form?.get('signature')).toBe('sig-abc')
    expect(form?.get('folder')).toBe('evidence-feed')
    expect((form?.get('file') as File).name).toBe('photo.png')
    expect([...(form?.keys() ?? [])].sort()).toEqual(['api_key', 'file', 'folder', 'signature', 'timestamp'])
  })

  it('never sets any request header, so the browser adds the multipart boundary', async () => {
    const { xhr, result } = setup()
    xhr.respond(200, JSON.stringify({ secure_url: SECURE_URL }))
    await result
    expect(xhr.headers).toEqual([])
  })

  it('resolves with the secure_url', async () => {
    const { xhr, result } = setup()
    xhr.respond(200, JSON.stringify({ secure_url: SECURE_URL, public_id: 'x' }))
    await expect(result).resolves.toBe(SECURE_URL)
  })

  it('reports progress from 0 to 1 and ignores non-computable events', async () => {
    const onProgress = vi.fn()
    const { xhr, result } = setup({ onProgress })
    xhr.progress(0, 100)
    xhr.progress(50, 100)
    xhr.progress(10, 0, false)
    xhr.progress(100, 100)
    xhr.respond(200, JSON.stringify({ secure_url: SECURE_URL }))
    await result
    expect(onProgress.mock.calls.map(([value]) => value as number)).toEqual([0, 0.5, 1])
  })

  it('clamps progress to the 0..1 range', async () => {
    const onProgress = vi.fn()
    const { xhr, result } = setup({ onProgress })
    xhr.progress(150, 100)
    xhr.respond(200, JSON.stringify({ secure_url: SECURE_URL }))
    await result
    expect(onProgress.mock.calls[0]?.[0]).toBe(1)
  })

  it('rejects with a generic error for a non-2xx status, without echoing the response body', async () => {
    const { xhr, result } = setup()
    xhr.respond(401, JSON.stringify({ error: { message: 'Invalid Signature secret-detail' } }))
    const error: unknown = await result.catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toMatch(/401/)
    expect((error as Error).message).not.toContain('secret-detail')
  })

  it('rejects when a 2xx response has no valid secure_url', async () => {
    for (const body of ['{}', '{"secure_url": 42}', '{"secure_url": "not a url"}', 'not json']) {
      const { xhr, result } = setup()
      xhr.respond(200, body)
      await expect(result, body).rejects.toThrowError(/invalid/i)
    }
  })

  it('rejects an insecure secure_url', async () => {
    const { xhr, result } = setup()
    xhr.respond(200, JSON.stringify({ secure_url: 'http://res.cloudinary.com/a.png' }))
    await expect(result).rejects.toThrowError(/invalid/i)
  })

  it('rejects on a network error', async () => {
    const { xhr, result } = setup()
    xhr.fire('error')
    await expect(result).rejects.toThrowError(/network/i)
  })

  it('aborts the request and rejects with AbortError when the signal fires', async () => {
    const controller = new AbortController()
    const { xhr, result } = setup({ signal: controller.signal })
    controller.abort()
    const error: unknown = await result.catch((caught: unknown) => caught)
    expect(xhr.aborted).toHaveBeenCalledTimes(1)
    expect(error).toBeInstanceOf(DOMException)
    expect((error as DOMException).name).toBe('AbortError')
  })

  it('rejects with AbortError without sending when the signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const { xhr, result } = setup({ signal: controller.signal })
    const error: unknown = await result.catch((caught: unknown) => caught)
    expect((error as DOMException).name).toBe('AbortError')
    expect(xhr.sent).toBeUndefined()
  })
})
