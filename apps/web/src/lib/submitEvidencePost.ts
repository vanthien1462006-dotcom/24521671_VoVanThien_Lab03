import type { FeedAction } from '../types/feedActions.ts'
import type { ClientRequestId, SubmitStep } from '../types/offlineQueue.ts'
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

/** How long each network step may take before the pending card turns failed (13.4.1). */
export const SUBMIT_TIMEOUTS_MS: Readonly<Record<SubmitStep, number>> = Object.freeze({
  sign: 10_000,
  upload: 60_000,
  create: 10_000,
})

/** A step failed or ran out of time. The message never carries the server's text. */
export class SubmitStepError extends Error {
  readonly step: SubmitStep
  readonly reason: 'timeout' | 'failed'

  constructor(step: SubmitStep, reason: 'timeout' | 'failed', options?: { cause?: unknown }) {
    super(reason === 'timeout' ? `The ${step} step timed out` : `The ${step} step failed`, options)
    this.name = 'SubmitStepError'
    this.step = step
    this.reason = reason
  }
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
 * Runs one step with its own signal. The signal aborts when the caller aborts or when the
 * step's time is up; a timeout rejects with `SubmitStepError(step, 'timeout')`, any other
 * failure except the caller's abort with `SubmitStepError(step, 'failed')`.
 */
async function runStep<T>(step: SubmitStep, outer: AbortSignal | undefined, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  throwIfAborted(outer)
  const controller = new AbortController()
  const forwardAbort = () => controller.abort(outer?.reason)
  outer?.addEventListener('abort', forwardAbort, { once: true })
  let timer: ReturnType<typeof setTimeout> | undefined
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort(new DOMException('Timed out', 'TimeoutError'))
      reject(new SubmitStepError(step, 'timeout'))
    }, SUBMIT_TIMEOUTS_MS[step])
  })
  try {
    return await Promise.race([work(controller.signal), timedOut])
  } catch (error) {
    if (error instanceof SubmitStepError || isAbort(error, outer)) {
      throw error
    }
    throw new SubmitStepError(step, 'failed', { cause: error })
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', forwardAbort)
  }
}

/**
 * Signs, uploads straight to Cloudinary and creates the post with its `clientRequestId`,
 * then dispatches `CONFIRMED`. Each step has a timeout (`SUBMIT_TIMEOUTS_MS`). The pending
 * card is not handled here: it lives in the `useOptimisticFeed` layer. A failure rejects
 * with a `SubmitStepError` naming the step; an abort resolves with `aborted`, because
 * leaving the page is not an error.
 */
export async function submitEvidencePost(options: SubmitEvidencePostOptions): Promise<SubmitResult> {
  const { file, caption, token, clientRequestId, dispatch, deps, signal, onProgress } = options
  try {
    const signed = await runStep('sign', signal, (stepSignal) => deps.requestSignature({ file, token, signal: stepSignal }))
    const mediaUrl = await runStep('upload', signal, (stepSignal) =>
      deps.upload({ file, signed, signal: stepSignal, onProgress: (fraction) => onProgress?.(fraction) }),
    )
    const post = await runStep('create', signal, (stepSignal) =>
      deps.createPost({ caption, mediaUrl, token, clientRequestId, signal: stepSignal }),
    )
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
