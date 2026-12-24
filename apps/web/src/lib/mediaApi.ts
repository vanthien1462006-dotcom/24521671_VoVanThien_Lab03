import * as z from 'zod/v4'
import { PostSchema } from '../types/post.ts'
import type { Post } from '../types/post.ts'

export interface RequestInitLike {
  method: string
  headers: Record<string, string>
  body?: string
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

async function requestJson(method: string, path: string, payload: unknown, options: CommonOptions): Promise<unknown> {
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init))
  const init: RequestInitLike = {
    method,
    headers: {
      authorization: `Bearer ${options.token}`,
      ...(payload === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    ...(options.signal ? { signal: options.signal } : {}),
  }
  const response = await fetchImpl(`${options.baseUrl ?? ''}${path}`, init)
  if (!response.ok) {
    throw new Error(`Request to ${path} failed with status ${response.status}`)
  }
  return response.json()
}

function postJson(path: string, payload: unknown, options: CommonOptions): Promise<unknown> {
  return requestJson('POST', path, payload, options)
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

const KNOWN_ROLES = ['member', 'moderator'] as const
export type RoleName = (typeof KNOWN_ROLES)[number]

const MyRolesSchema = z.object({ roles: z.array(z.string()) })

/** The caller's roles (Bonus 2). A 503 means the API has no PostgreSQL configured: no roles. */
export async function fetchMyRoles(options: CommonOptions): Promise<RoleName[]> {
  let body: unknown
  try {
    body = await requestJson('GET', '/api/v2/users/me', undefined, options)
  } catch (error) {
    if (error instanceof Error && /status 503$/.test(error.message)) {
      return []
    }
    throw error
  }
  const { roles } = MyRolesSchema.parse(body)
  return KNOWN_ROLES.filter((role) => roles.includes(role))
}

export interface SetPostVerifiedOptions extends CommonOptions {
  postId: string
  verified: boolean
}

const VerifyResponseSchema = z.object({ _id: z.string(), moderatorVerified: z.boolean() })

/** Moderator only: verifies (POST) or unverifies (DELETE) a post. Resolves with the new state. */
export async function setPostVerified(options: SetPostVerifiedOptions): Promise<boolean> {
  const path = `/api/v2/posts/${encodeURIComponent(options.postId)}/verify`
  const body = await requestJson(options.verified ? 'POST' : 'DELETE', path, undefined, options)
  return VerifyResponseSchema.parse(body).moderatorVerified
}

