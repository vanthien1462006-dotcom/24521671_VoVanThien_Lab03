import type { FeedAction } from '../types/feedActions.ts'
import type { ClientRequestId } from '../types/offlineQueue.ts'
import type { Post } from '../types/post.ts'
import type { SignResponse } from './mediaApi.ts'

/** The three network steps, injected so tests and the page can supply them. */
export interface SubmitDeps {
  requestSignature: (input: { file: File; token: string; signal?: AbortSignal }) => Promise<SignResponse>
  upload: (input: {
    file: File
    signed: SignResponse
    signal?: AbortSignal
    onProgress: (fraction: number) => void
  }) => Promise<string>
  createPost: (input: {
    caption: string
    mediaUrl: string
    token: string
    clientRequestId: ClientRequestId
    signal?: AbortSignal
  }) => Promise<Post>
}

export interface SubmitEvidencePostOptions {
  file: File
  caption: string
  token: string
  /** Made once per user intent and reused by every retry, so the API creates at most one post. */
  clientRequestId: ClientRequestId
  dispatch: (action: FeedAction) => void
  deps: SubmitDeps
  signal?: AbortSignal
  onProgress?: (fraction: number) => void
}

export type SubmitResult = { status: 'created'; post: Post } | { status: 'aborted' }

function isAbort(error: unknown, signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true || (error instanceof DOMException && error.name === 'AbortError')
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw new DOMException('The submission was aborted', 'AbortError')
  }
}

/**
 * Signs, uploads straight to Cloudinary and creates the post with its `clientRequestId`,
 * then dispatches `CONFIRMED`. The pending card is not handled here: it lives in the
 * `useOptimisticFeed` layer for as long as this promise runs. A failure is rethrown; an
 * abort resolves with `aborted`, because leaving the page is not an error.
 */
export async function submitEvidencePost(options: SubmitEvidencePostOptions): Promise<SubmitResult> {
  const { file, caption, token, clientRequestId, dispatch, deps, signal, onProgress } = options
  try {
    const signed = await deps.requestSignature({ file, token, signal })
    throwIfAborted(signal)
    const mediaUrl = await deps.upload({ file, signed, signal, onProgress: (fraction) => onProgress?.(fraction) })
    throwIfAborted(signal)
    const post = await deps.createPost({ caption, mediaUrl, token, clientRequestId, signal })
    // The server has the post now, so it is confirmed even if an abort came in meanwhile.
    dispatch({ type: 'CONFIRMED', post })
    return { status: 'created', post }
  } catch (error) {
    if (isAbort(error, signal)) {
      return { status: 'aborted' }
    }
    throw error
  }
}
