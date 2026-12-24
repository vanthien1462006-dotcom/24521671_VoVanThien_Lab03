import type { FeedAction, PendingPost } from '../types/feedActions.ts'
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
  createPost: (input: { caption: string; mediaUrl: string; token: string; signal?: AbortSignal }) => Promise<Post>
  randomUUID?: () => string
  now?: () => Date
}

export interface SubmitEvidencePostOptions {
  file: File
  caption: string
  token: string
  /** Shown on the pending card until the server answers. */
  author: { uid: string; username: string }
  /** A local URL of the chosen file (for example from `URL.createObjectURL`), shown on the pending card. */
  previewUrl: string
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
 * Shows the post at once as pending, then signs, uploads straight to Cloudinary
 * and creates the post. Success confirms the pending card; any failure or abort
 * after the optimistic add removes it. A failure is rethrown so the form can show
 * an alert; an abort resolves with `aborted`, because leaving the page is not an error.
 */
export async function submitEvidencePost(options: SubmitEvidencePostOptions): Promise<SubmitResult> {
  const { file, caption, token, author, previewUrl, dispatch, deps, signal, onProgress } = options
  const randomUUID = deps.randomUUID ?? (() => crypto.randomUUID())
  const now = deps.now ?? (() => new Date())

  const pending: PendingPost = {
    _id: `pending-${randomUUID()}`,
    authorUid: author.uid,
    username: author.username,
    caption,
    mediaUrl: previewUrl,
    createdAt: now().toISOString(),
    pending: true,
  }
  dispatch({ type: 'OPTIMISTIC_ADD', pending })

  try {
    const signed = await deps.requestSignature({ file, token, signal })
    throwIfAborted(signal)
    const mediaUrl = await deps.upload({ file, signed, signal, onProgress: (fraction) => onProgress?.(fraction) })
    throwIfAborted(signal)
    const post = await deps.createPost({ caption, mediaUrl, token, signal })
    // The server has the post now, so it is confirmed even if an abort came in meanwhile.
    dispatch({ type: 'CONFIRM', pendingId: pending._id, post })
    return { status: 'created', post }
  } catch (error) {
    dispatch({ type: 'ROLLBACK', pendingId: pending._id })
    if (isAbort(error, signal)) {
      return { status: 'aborted' }
    }
    throw error
  }
}
