import { PostListSchema } from '../types/post.ts'
import type { Post } from '../types/post.ts'
import { MatchListSchema } from '../types/streak.ts'
import type { MatchResult } from '../types/streak.ts'

/** The slice of `Response` this module reads. A fake in tests must carry `ok` and `status`. */
export interface ResponseLike {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

export type FetchLike = (input: string, init?: { signal?: AbortSignal }) => Promise<ResponseLike>

export interface FetchPostsOptions {
  signal?: AbortSignal
  fetchImpl?: FetchLike
  /** API origin without a trailing slash. Empty means same origin. */
  baseUrl?: string
}

/** Loads the newest posts. Throws on a non-ok status and on a payload that fails validation. */
export async function fetchPosts(options: FetchPostsOptions = {}): Promise<Post[]> {
  const { signal, baseUrl = '' } = options
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init))

  const response = await fetchImpl(`${baseUrl}/api/v2/posts`, signal ? { signal } : undefined)
  if (!response.ok) {
    throw new Error(`Loading posts failed with status ${response.status}`)
  }
  const parsed = PostListSchema.safeParse(await response.json())
  if (!parsed.success) {
    throw new Error('Loading posts failed: the response is invalid')
  }
  return parsed.data
}

export type FetchMatchesOptions = FetchPostsOptions

/** Loads the matches, newest matchday first. Throws on a non-ok status and on a payload that fails validation. */
export async function fetchMatches(options: FetchMatchesOptions = {}): Promise<MatchResult[]> {
  const { signal, baseUrl = '' } = options
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init))

  const response = await fetchImpl(`${baseUrl}/api/v2/matches`, signal ? { signal } : undefined)
  if (!response.ok) {
    throw new Error(`Loading matches failed with status ${response.status}`)
  }
  const parsed = MatchListSchema.safeParse(await response.json())
  if (!parsed.success) {
    throw new Error('Loading matches failed: the response is invalid')
  }
  return parsed.data
}

