import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FeedAction } from '../types/feedActions.ts'
import type { Post } from '../types/post.ts'
import type { SignResponse } from './mediaApi.ts'
import { SUBMIT_TIMEOUTS_MS, SubmitStepError, submitEvidencePost } from './submitEvidencePost.ts'
import type { SubmitDeps } from './submitEvidencePost.ts'

const UUID = '3f2b8c1e-0a4d-4e8b-9c7f-1d2e3f4a5b6c'
const MEDIA_URL = 'https://res.cloudinary.com/sample-cloud/image/upload/evidence/a.png'
const file = new File([new Uint8Array(10)], 'a.png', { type: 'image/png' })

const signed: SignResponse = {
  uploadUrl: 'https://api.cloudinary.com/v1_1/sample-cloud/image/upload',
  apiKey: 'public-key',
  cloudName: 'sample-cloud',
  timestamp: 1,
  folder: 'evidence-feed',
  signature: 'sig',
  expiresAt: 3601,
}

const created: Post = {
  _id: 'server-1',
  authorUid: 'uid-1',
  username: 'sample_user',
  caption: 'A caption',
  mediaUrl: MEDIA_URL,
  createdAt: '2026-12-24T08:00:00.000Z',
}

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

function setup(overrides: Partial<SubmitDeps> = {}) {
  const actions: FeedAction[] = []
  const dispatch = vi.fn((action: FeedAction) => {
    actions.push(action)
  })
  const deps: SubmitDeps = {
    requestSignature: vi.fn(() => Promise.resolve(signed)),
    upload: vi.fn(({ onProgress }) => {
      onProgress(0.5)
      onProgress(1)
      return Promise.resolve(MEDIA_URL)
    }),
    createPost: vi.fn(() => Promise.resolve(created)),
    ...overrides,
  }
  const onProgress = vi.fn()
  const options = {
    file,
    caption: 'A caption',
    token: 'id-token',
    clientRequestId: UUID,
    dispatch,
    deps,
    onProgress,
  }
  return { actions, dispatch, deps, onProgress, options }
}

describe('submitEvidencePost', () => {
  it('signs, uploads, creates with the clientRequestId and dispatches CONFIRMED, in that order', async () => {
    const { actions, deps, options } = setup()

    const result = await submitEvidencePost(options)

    expect(result).toEqual({ status: 'created', post: created })
    expect(actions).toEqual([{ type: 'CONFIRMED', post: created }])
    expect(deps.requestSignature).toHaveBeenCalledWith(expect.objectContaining({ file, token: 'id-token' }))
    expect(deps.upload).toHaveBeenCalledWith(expect.objectContaining({ file, signed }))
    expect(deps.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ caption: 'A caption', mediaUrl: MEDIA_URL, token: 'id-token', clientRequestId: UUID }),
    )
  })

  it('forwards the upload progress', async () => {
    const { onProgress, options } = setup()
    await submitEvidencePost(options)
    expect(onProgress.mock.calls).toEqual([[0.5], [1]])
  })

  it('gives every step a signal that aborts when the caller aborts', async () => {
    const controller = new AbortController()
    const seen: AbortSignal[] = []
    const { options } = setup({
      requestSignature: ({ signal }) => {
        if (signal) seen.push(signal)
        return Promise.resolve(signed)
      },
      upload: ({ signal }) => {
        if (signal) seen.push(signal)
        return Promise.resolve(MEDIA_URL)
      },
      createPost: ({ signal }) => {
        if (signal) seen.push(signal)
        return Promise.resolve(created)
      },
    })
    await submitEvidencePost({ ...options, signal: controller.signal })
    expect(seen).toHaveLength(3)
    expect(seen.every((signal) => !signal.aborted)).toBe(true)
  })

  it.each([
    ['a signing failure', { requestSignature: () => Promise.reject(new Error('sign failed')) }],
    ['an upload failure', { upload: () => Promise.reject(new Error('Upload failed with status 500')) }],
    ['an API 401', { createPost: () => Promise.reject(new Error('Request to /api/v2/posts failed with status 401')) }],
  ])('dispatches nothing and rethrows on %s, naming the step', async (_name, overrides: Partial<SubmitDeps>) => {
    const { actions, options } = setup(overrides)
    const error: unknown = await submitEvidencePost(options).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(SubmitStepError)
    const expected = 'requestSignature' in overrides ? 'sign' : 'upload' in overrides ? 'upload' : 'create'
    expect(error).toMatchObject({ step: expected, reason: 'failed' })
    expect(actions).toEqual([])
  })

  it('resolves as aborted on abort instead of throwing to the UI', async () => {
    const { actions, deps, options } = setup({ upload: () => Promise.reject(abortError()) })
    const result = await submitEvidencePost(options)
    expect(result).toEqual({ status: 'aborted' })
    expect(actions).toEqual([])
    expect(deps.createPost).not.toHaveBeenCalled()
  })

  it('treats an already aborted signal as an abort, even when a step resolves', async () => {
    const controller = new AbortController()
    const { actions, options } = setup({
      requestSignature: () => {
        controller.abort()
        return Promise.resolve(signed)
      },
    })
    const result = await submitEvidencePost({ ...options, signal: controller.signal })
    expect(result).toEqual({ status: 'aborted' })
    expect(actions).toEqual([])
  })
})

describe('submitEvidencePost after the server answered', () => {
  it('confirms a created post even when the abort arrives during the create call', async () => {
    const controller = new AbortController()
    const { actions, options } = setup({
      createPost: () => {
        controller.abort()
        return Promise.resolve(created)
      },
    })
    const result = await submitEvidencePost({ ...options, signal: controller.signal })
    expect(result).toEqual({ status: 'created', post: created })
    expect(actions.map((action) => action.type)).toEqual(['CONFIRMED'])
  })
})

describe('submitEvidencePost timeouts', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  function hanging(seen: AbortSignal[]) {
    return ({ signal }: { signal?: AbortSignal }) => {
      if (signal) seen.push(signal)
      return new Promise<never>(() => undefined)
    }
  }

  it('uses 10 s to sign, 60 s to upload and 10 s to create', () => {
    expect(SUBMIT_TIMEOUTS_MS).toEqual({ sign: 10_000, upload: 60_000, create: 10_000 })
  })

  it.each([
    ['sign', 10_000],
    ['upload', 60_000],
    ['create', 10_000],
  ] as const)('fails the %s step after %i ms and aborts its request', async (step, ms) => {
    vi.useFakeTimers()
    const seen: AbortSignal[] = []
    const overrides: Partial<SubmitDeps> =
      step === 'sign'
        ? { requestSignature: hanging(seen) }
        : step === 'upload'
          ? { upload: hanging(seen) }
          : { createPost: hanging(seen) }
    const { actions, options } = setup(overrides)
    const outcome = submitEvidencePost(options).catch((caught: unknown) => caught)

    await vi.advanceTimersByTimeAsync(ms - 1)
    expect(seen[0]?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)

    const error = await outcome
    expect(error).toBeInstanceOf(SubmitStepError)
    expect(error).toMatchObject({ step, reason: 'timeout' })
    expect(seen[0]?.aborted).toBe(true)
    expect(actions).toEqual([])
  })

  it('clears the timer of a step that finished in time', async () => {
    vi.useFakeTimers()
    const { options } = setup()
    await submitEvidencePost(options)
    expect(vi.getTimerCount()).toBe(0)
  })
})
