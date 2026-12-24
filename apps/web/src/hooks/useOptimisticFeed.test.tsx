import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Post } from '../types/post.ts'
import { useOptimisticFeed } from './useOptimisticFeed.ts'
import type { PendingOutcome } from './useOptimisticFeed.ts'

const ID_A = '0f8fad5b-d9cb-469f-a165-70867728950e'
const ID_B = '7c9e6679-7425-40de-944b-e07fc1f90ae7'

function draft(clientRequestId: string) {
  return { clientRequestId, caption: `caption ${clientRequestId}`, previewUrl: `blob:local/${clientRequestId}` }
}

function confirmedPost(clientRequestId: string | undefined, id = 'post-1'): Post {
  return {
    _id: id,
    authorUid: 'uid-1',
    username: 'sample_user',
    caption: 'caption',
    mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
    createdAt: '2026-12-11T07:00:00.000Z',
    ...(clientRequestId === undefined ? {} : { clientRequestId }),
  }
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function setup(initial: readonly Post[] = []) {
  const revoke = vi.fn<(url: string) => void>()
  const view = renderHook(({ confirmed }) => useOptimisticFeed(confirmed, { revoke }), {
    initialProps: { confirmed: initial },
  })
  return { ...view, revoke }
}

afterEach(() => {
  cleanup()
})

describe('useOptimisticFeed', () => {
  it('starts with no pending entries', () => {
    const { result } = setup()
    expect(result.current.pending).toEqual([])
  })

  it('shows a sending entry inside the transition', async () => {
    const { result } = setup()
    const work = deferred<PendingOutcome>()
    act(() => {
      void result.current.run(draft(ID_A), () => work.promise)
    })
    expect(result.current.pending).toEqual([{ ...draft(ID_A), status: 'sending' }])
    await act(async () => {
      work.resolve({ kind: 'confirmed' })
      await work.promise
    })
  })

  it('drops the entry once confirmed holds its post (HTTP answer first)', async () => {
    const { result, rerender, revoke } = setup()
    const work = deferred<PendingOutcome>()
    act(() => {
      void result.current.run(draft(ID_A), () => work.promise)
    })
    await act(async () => {
      rerender({ confirmed: [confirmedPost(ID_A)] })
      work.resolve({ kind: 'confirmed' })
      await work.promise
    })
    expect(result.current.pending).toEqual([])
    expect(revoke).toHaveBeenCalledWith(`blob:local/${ID_A}`)
  })

  it('hides the entry as soon as a realtime post with its id arrives (Pusher first)', async () => {
    const { result, rerender } = setup()
    const work = deferred<PendingOutcome>()
    act(() => {
      void result.current.run(draft(ID_A), () => work.promise)
    })
    act(() => {
      rerender({ confirmed: [confirmedPost(ID_A)] })
    })
    // The HTTP answer has not come yet, but the feed must not show both.
    expect(result.current.pending).toEqual([])
    await act(async () => {
      work.resolve({ kind: 'confirmed' })
      await work.promise
    })
    expect(result.current.pending).toEqual([])
  })

  it('keeps a failed entry as failed after the transition ends, with the failed step', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.run(draft(ID_A), () => Promise.resolve<PendingOutcome>({ kind: 'failed', step: 'upload' }))
    })
    expect(result.current.pending).toEqual([{ ...draft(ID_A), status: 'failed', failedStep: 'upload' }])
  })

  it('marks the entry failed when the work throws', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.run(draft(ID_A), () => Promise.reject(new Error('boom')))
    })
    expect(result.current.pending).toEqual([{ ...draft(ID_A), status: 'failed' }])
  })

  it('keeps a queued entry as queued', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.run(draft(ID_A), () => Promise.resolve<PendingOutcome>({ kind: 'queued' }))
    })
    expect(result.current.pending).toEqual([{ ...draft(ID_A), status: 'queued' }])
  })

  it('shows a retried entry as sending in place, then confirmed removes it', async () => {
    const { result, rerender } = setup()
    await act(async () => {
      await result.current.run(draft(ID_B), () => Promise.resolve<PendingOutcome>({ kind: 'failed', step: 'create' }))
      await result.current.run(draft(ID_A), () => Promise.resolve<PendingOutcome>({ kind: 'failed', step: 'sign' }))
    })
    expect(result.current.pending.map((entry) => entry.clientRequestId)).toEqual([ID_A, ID_B])
    const retry = deferred<PendingOutcome>()
    act(() => {
      void result.current.run(draft(ID_B), () => retry.promise)
    })
    expect(result.current.pending.map((entry) => [entry.clientRequestId, entry.status])).toEqual([
      [ID_A, 'failed'],
      [ID_B, 'sending'],
    ])
    await act(async () => {
      rerender({ confirmed: [confirmedPost(ID_B)] })
      retry.resolve({ kind: 'confirmed' })
      await retry.promise
    })
    expect(result.current.pending.map((entry) => entry.clientRequestId)).toEqual([ID_A])
  })

  it('discard removes a settled entry and revokes its preview URL', async () => {
    const { result, revoke } = setup()
    await act(async () => {
      await result.current.run(draft(ID_A), () => Promise.resolve<PendingOutcome>({ kind: 'failed', step: 'create' }))
    })
    act(() => {
      result.current.discard(ID_A)
    })
    expect(result.current.pending).toEqual([])
    expect(revoke).toHaveBeenCalledWith(`blob:local/${ID_A}`)
  })

  it('an aborted submit leaves no entry behind', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.run(draft(ID_A), () => Promise.resolve<PendingOutcome>({ kind: 'discarded' }))
    })
    expect(result.current.pending).toEqual([])
  })

  it('ignores confirmed posts without a clientRequestId', async () => {
    const { result } = setup([confirmedPost(undefined)])
    await act(async () => {
      await result.current.run(draft(ID_A), () => Promise.resolve<PendingOutcome>({ kind: 'queued' }))
    })
    expect(result.current.pending).toHaveLength(1)
  })
})
