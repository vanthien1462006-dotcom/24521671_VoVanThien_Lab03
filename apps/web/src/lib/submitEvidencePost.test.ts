import { describe, expect, it, vi } from 'vitest'
import type { FeedAction } from '../types/feedActions.ts'
import type { Post } from '../types/post.ts'
import type { SignResponse } from './mediaApi.ts'
import { submitEvidencePost } from './submitEvidencePost.ts'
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
    randomUUID: () => UUID,
    now: () => new Date('2026-12-24T07:59:00.000Z'),
    ...overrides,
  }
  const onProgress = vi.fn()
  const options = {
    file,
    caption: 'A caption',
    token: 'id-token',
    author: { uid: 'uid-1', username: 'sample_user' },
    previewUrl: 'blob:preview-1',
    dispatch,
    deps,
    onProgress,
  }
  return { actions, dispatch, deps, onProgress, options }
}

describe('submitEvidencePost', () => {
  it('adds a pending post, signs, uploads, creates and confirms, in that order', async () => {
    const { actions, deps, options } = setup()

    const result = await submitEvidencePost(options)

    expect(result).toEqual({ status: 'created', post: created })
    expect(actions.map((action) => action.type)).toEqual(['OPTIMISTIC_ADD', 'CONFIRM'])
    expect(actions[0]).toEqual({
      type: 'OPTIMISTIC_ADD',
      pending: {
        _id: `pending-${UUID}`,
        authorUid: 'uid-1',
        username: 'sample_user',
        caption: 'A caption',
        mediaUrl: 'blob:preview-1',
        createdAt: '2026-12-24T07:59:00.000Z',
        pending: true,
      },
    })
    expect(actions[1]).toEqual({ type: 'CONFIRM', pendingId: `pending-${UUID}`, post: created })
    expect(deps.requestSignature).toHaveBeenCalledWith(expect.objectContaining({ file, token: 'id-token' }))
    expect(deps.upload).toHaveBeenCalledWith(expect.objectContaining({ file, signed }))
    expect(deps.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ caption: 'A caption', mediaUrl: MEDIA_URL, token: 'id-token' }),
    )
  })

  it('forwards the upload progress', async () => {
    const { onProgress, options } = setup()
    await submitEvidencePost(options)
    expect(onProgress.mock.calls).toEqual([[0.5], [1]])
  })

  it('passes the abort signal to every step', async () => {
    const controller = new AbortController()
    const { deps, options } = setup()
    await submitEvidencePost({ ...options, signal: controller.signal })
    expect(deps.requestSignature).toHaveBeenCalledWith(expect.objectContaining({ signal: controller.signal }))
    expect(deps.upload).toHaveBeenCalledWith(expect.objectContaining({ signal: controller.signal }))
    expect(deps.createPost).toHaveBeenCalledWith(expect.objectContaining({ signal: controller.signal }))
  })

  it.each([
    ['a signing failure', { requestSignature: () => Promise.reject(new Error('sign failed')) }],
    ['an upload failure', { upload: () => Promise.reject(new Error('Upload failed with status 500')) }],
    ['an API 401', { createPost: () => Promise.reject(new Error('Request to /api/v2/posts failed with status 401')) }],
  ])('rolls back and rethrows on %s', async (_name, overrides: Partial<SubmitDeps>) => {
    const { actions, options } = setup(overrides)
    await expect(submitEvidencePost(options)).rejects.toThrow()
    expect(actions).toEqual([
      expect.objectContaining({ type: 'OPTIMISTIC_ADD' }),
      { type: 'ROLLBACK', pendingId: `pending-${UUID}` },
    ])
  })

  it('rolls back on abort and resolves instead of throwing to the UI', async () => {
    const { actions, deps, options } = setup({ upload: () => Promise.reject(abortError()) })
    const result = await submitEvidencePost(options)
    expect(result).toEqual({ status: 'aborted' })
    expect(actions.map((action) => action.type)).toEqual(['OPTIMISTIC_ADD', 'ROLLBACK'])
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
    expect(actions.map((action) => action.type)).toEqual(['OPTIMISTIC_ADD', 'ROLLBACK'])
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
    expect(actions.map((action) => action.type)).toEqual(['OPTIMISTIC_ADD', 'CONFIRM'])
  })
})
