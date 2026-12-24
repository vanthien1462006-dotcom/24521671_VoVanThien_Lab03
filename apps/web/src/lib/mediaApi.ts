import * as z from 'zod/v4'
import { PostSchema } from '../types/post.ts'
import type { Post } from '../types/post.ts'

export interface RequestInitLike {
  method: string
  headers: Record<string, string>
  body: string
  signal?: AbortSignal
}

export interface ResponseLike {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

export type FetchLike = (input: string, init: RequestInitLike) => Promise<ResponseLike>

export type ImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp'

/** Strict, like the server's: a stray field in the response (such as a secret) makes the whole response invalid. */
const SignResponseSchema = z
  .object({
    uploadUrl: z.url(),
    apiKey: z.string().min(1),
    cloudName: z.string().min(1),
    timestamp: z.number().int(),
    folder: z.string().min(1),
    signature: z.string().min(1),
    expiresAt: z.number().int(),
  })
  .strict()

export type SignResponse = z.infer<typeof SignResponseSchema>

interface CommonOptions {
  token: string
  signal?: AbortSignal
  fetchImpl?: FetchLike
  /** API origin without a trailing slash; empty means same origin. */
  baseUrl?: string
}

async function postJson(path: string, payload: unknown, options: CommonOptions): Promise<unknown> {
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init))
  const init: RequestInitLike = {
    method: 'POST',
    headers: {
      authorization: `Bearer ${options.token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
    ...(options.signal ? { signal: options.signal } : {}),
  }
  const response = await fetchImpl(`${options.baseUrl ?? ''}${path}`, init)
  if (!response.ok) {
    throw new Error(`Request to ${path} failed with status ${response.status}`)
  }
  return response.json()
}

export interface RequestSignatureOptions extends CommonOptions {
  mimeType: ImageMimeType
  size: number
}

export async function requestSignature(options: RequestSignatureOptions): Promise<SignResponse> {
  const body = await postJson('/api/v2/media/sign', { mimeType: options.mimeType, size: options.size }, options)
  const parsed = SignResponseSchema.safeParse(body)
  if (!parsed.success) {
    throw new Error('The signature response is invalid')
  }
  return parsed.data
}

export interface CreatePostOptions extends CommonOptions {
  caption: string
  mediaUrl: string
  /** One submit intent (Bonus 1); the API answers a repeat with the stored post. */
  clientRequestId?: string
}

export async function createPost(options: CreatePostOptions): Promise<Post> {
  const payload = {
    caption: options.caption,
    mediaUrl: options.mediaUrl,
    ...(options.clientRequestId === undefined ? {} : { clientRequestId: options.clientRequestId }),
  }
  const body = await postJson('/api/v2/posts', payload, options)
  const parsed = PostSchema.safeParse(body)
  if (!parsed.success) {
    throw new Error('The post response is invalid')
  }
  return parsed.data
}
