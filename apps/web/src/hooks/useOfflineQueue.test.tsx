import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { memoryQueueStore } from '../lib/offlineQueue.ts'
import type { FlushReport } from '../lib/offlineQueue.ts'
import type { QueueRecord, QueueStore } from '../types/offlineQueue.ts'
import { useOfflineQueue } from './useOfflineQueue.ts'
import type { OnlineTarget } from './useOfflineQueue.ts'

const blob = new Blob([new Uint8Array(4)], { type: 'image/png' })

function record(id: string, createdAt = 1): QueueRecord {
  return { clientRequestId: id, caption: `caption ${id}`, file: blob, createdAt, attempts: 0 }
}

function fakeWindow(onLine: boolean) {
  const events = new EventTarget()
  const target: OnlineTarget & { navigator: { onLine: boolean } } = {
    navigator: { onLine },
    addEventListener: vi.fn((type: string, listener: EventListener) => events.addEventListener(type, listener)),
    removeEventListener: vi.fn((type: string, listener: EventListener) => events.removeEventListener(type, listener)),
  }
  return {
    target,
    goOnline() {
      target.navigator.onLine = true
      events.dispatchEvent(new Event('online'))
    },
  }
}

function setup(options: { store?: QueueStore; onLine?: boolean; canFlush?: boolean } = {}) {
  const store = options.store ?? memoryQueueStore()
  const win = fakeWindow(options.onLine ?? true)
  const send = vi.fn<(item: QueueRecord, token: string) => Promise<void>>(() => Promise.resolve())
  const onRestore = vi.fn<(records: QueueRecord[]) => void>()
  const onFlushed = vi.fn<(report: FlushReport) => void>()
  const view = renderHook(
    ({ canFlush }) =>
      useOfflineQueue({ store, target: win.target, canFlush, getToken: () => Promise.resolve('token'), send, onRestore, onFlushed }),
    { initialProps: { canFlush: options.canFlush ?? true } },
  )
  return { ...view, store, win, send, onRestore, onFlushed }
}

afterEach(() => {
  cleanup()
})

describe('useOfflineQueue', () => {
  it('reports the online state of the target', () => {
    const { result, win } = setup({ onLine: false })
    expect(result.current.isOnline()).toBe(false)
    win.target.navigator.onLine = true
    expect(result.current.isOnline()).toBe(true)
  })

  it('queues a submit while offline and sends nothing', async () => {
    const { result, store, send } = setup({ onLine: false })
    await act(async () => {
      await result.current.enqueue(record('a'))
    })
    expect((await store.list()).map((item) => item.clientRequestId)).toEqual(['a'])
    expect(send).not.toHaveBeenCalled()
  })

  it('flushes once when the online event fires', async () => {
    const { result, win, send, store, onFlushed } = setup({ onLine: false })
    await act(async () => {
      await result.current.enqueue(record('a'))
    })
    await act(async () => {
      win.goOnline()
    })
    await waitFor(() => expect(onFlushed).toHaveBeenCalledTimes(1))
    expect(send).toHaveBeenCalledTimes(1)
    expect(onFlushed).toHaveBeenCalledWith({ sent: ['a'], rejected: [], stoppedAt: undefined })
    expect(await store.list()).toEqual([])
  })

  it('removes the online listener on unmount', () => {
    const { unmount, win } = setup()
    const added = vi.mocked(win.target.addEventListener).mock.calls.find(([type]) => type === 'online')
    unmount()
    const removed = vi.mocked(win.target.removeEventListener).mock.calls.find(([type]) => type === 'online')
    expect(added?.[1]).toBeDefined()
    expect(removed?.[1]).toBe(added?.[1])
  })

  it('on mount, restores items left by a previous page and flushes them when online', async () => {
    const store = memoryQueueStore([record('left', 1)])
    const { onRestore, send, onFlushed } = setup({ store, onLine: true })
    await waitFor(() => expect(onFlushed).toHaveBeenCalledTimes(1))
    expect(onRestore).toHaveBeenCalledWith([expect.objectContaining({ clientRequestId: 'left' })])
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ clientRequestId: 'left' }), 'token')
  })

  it('on mount while offline, restores items but does not flush', async () => {
    const store = memoryQueueStore([record('left', 1)])
    const { onRestore, send } = setup({ store, onLine: false })
    await waitFor(() => expect(onRestore).toHaveBeenCalledTimes(1))
    expect(send).not.toHaveBeenCalled()
  })

  it('removes an item on request', async () => {
    const store = memoryQueueStore([record('a', 1)])
    const { result } = setup({ store, onLine: false })
    await act(async () => {
      await result.current.remove('a')
    })
    expect(await store.list()).toEqual([])
  })

  it('waits for canFlush (the restored sign-in) before the mount flush, then flushes once', async () => {
    const store = memoryQueueStore([record('left', 1)])
    const { onRestore, send, onFlushed, rerender } = setup({ store, onLine: true, canFlush: false })
    await waitFor(() => expect(onRestore).toHaveBeenCalledTimes(1))
    expect(send).not.toHaveBeenCalled()
    rerender({ canFlush: true })
    await waitFor(() => expect(onFlushed).toHaveBeenCalledTimes(1))
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('does not flush on the online event while canFlush is false', async () => {
    const store = memoryQueueStore([record('a', 1)])
    const { win, send, onRestore } = setup({ store, onLine: false, canFlush: false })
    await waitFor(() => expect(onRestore).toHaveBeenCalledTimes(1))
    await act(async () => {
      win.goOnline()
    })
    expect(send).not.toHaveBeenCalled()
  })
})
