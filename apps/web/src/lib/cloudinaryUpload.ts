import * as z from 'zod/v4'
import { buildFormData } from './buildFormData.ts'

/** The signed fields the API returned. The browser sends exactly these plus the file. */
export interface SignedUploadFields {
  uploadUrl: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
}

interface UploadProgressEvent {
  lengthComputable: boolean
  loaded: number
  total: number
}

/** The slice of XMLHttpRequest this module uses, so tests can inject a fake. */
export interface XhrLike {
  readonly status: number
  readonly responseText: string
  readonly upload: {
    addEventListener(type: 'progress', listener: (event: UploadProgressEvent) => void): void
  }
  open(method: string, url: string): void
  send(body: FormData): void
  abort(): void
  addEventListener(type: 'load' | 'error' | 'abort', listener: () => void): void
}

export interface UploadOptions {
  file: Blob
  signed: SignedUploadFields
  signal?: AbortSignal
  /** Called with a fraction from 0 to 1 as bytes are sent. */
  onProgress?: (fraction: number) => void
  createXhr?: () => XhrLike
}

const UploadResultSchema = z.object({ secure_url: z.url().startsWith('https://') })

function abortError(): DOMException {
  return new DOMException('The upload was aborted', 'AbortError')
}

/**
 * Sends a file straight to Cloudinary with a signed multipart request. It uses
 * XMLHttpRequest because `fetch` cannot report upload progress. No header is set:
 * the browser adds the multipart Content-Type with its boundary. Resolves with
 * the validated `secure_url`.
 */
export function uploadToCloudinary(options: UploadOptions): Promise<string> {
  const { file, signed, signal, onProgress } = options
  const xhr = (options.createXhr ?? (() => new XMLHttpRequest()))()

  return new Promise<string>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }

    const onAbortSignal = () => xhr.abort()
    signal?.addEventListener('abort', onAbortSignal, { once: true })
    const finish = () => signal?.removeEventListener('abort', onAbortSignal)

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(1, Math.max(0, event.loaded / event.total)))
      }
    })

    xhr.addEventListener('load', () => {
      finish()
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`Upload failed with status ${xhr.status}`))
        return
      }
      let body: unknown
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        reject(new Error('Upload failed: the response is invalid'))
        return
      }
      const parsed = UploadResultSchema.safeParse(body)
      if (!parsed.success) {
        reject(new Error('Upload failed: the response is invalid'))
        return
      }
      resolve(parsed.data.secure_url)
    })
    xhr.addEventListener('error', () => {
      finish()
      reject(new Error('Upload failed: network error'))
    })
    xhr.addEventListener('abort', () => {
      finish()
      reject(abortError())
    })

    xhr.open('POST', signed.uploadUrl)
    // The file goes last, after every signed field.
    xhr.send(
      buildFormData({
        api_key: signed.apiKey,
        timestamp: String(signed.timestamp),
        signature: signed.signature,
        folder: signed.folder,
        file,
      }),
    )
  })
}
