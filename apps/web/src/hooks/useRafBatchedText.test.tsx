import { act, cleanup, renderHook } from '@testing-library/react'
import { Profiler, StrictMode } from 'react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useRafBatchedText } from './useRafBatchedText.ts'

/** A manual frame clock: callbacks run only when the test calls `tick`. */
function createFrameClock() {
  let nextId = 1
  const pending = new Map<number, FrameRequestCallback>()
  const requestFrame = vi.fn((callback: FrameRequestCallback) => {
    const id = nextId
    nextId += 1
    pending.set(id, callback)
    return id
  })
  const cancelFrame = vi.fn((id: number) => {
    pending.delete(id)
  })
  return {
    requestFrame,
    cancelFrame,
    pendingCount: () => pending.size,
    tick() {
      const callbacks = [...pending.values()]
      pending.clear()
      act(() => {
        for (const callback of callbacks) {
          callback(16)
        }
      })
    },
  }
}

function renderBatched(clock: ReturnType<typeof createFrameClock>) {
  let commits = 0
  const wrapper = ({ children }: { children: ReactNode }) => (
    <StrictMode>
      <Profiler
        id="batched"
        onRender={() => {
          commits += 1
        }}
      >
        {children}
      </Profiler>
    </StrictMode>
  )
  const view = renderHook(
    () => useRafBatchedText({ requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame }),
    { wrapper },
  )
  return { ...view, commits: () => commits }
}

afterEach(() => {
  cleanup()
})

describe('useRafBatchedText', () => {
  it('starts empty', () => {
    const clock = createFrameClock()
    const { result } = renderBatched(clock)
    expect(result.current.text).toBe('')
    expect(clock.requestFrame).not.toHaveBeenCalled()
  })

  it('turns 100 appends in one frame into one frame request and one commit', () => {
    const clock = createFrameClock()
    const { result, commits } = renderBatched(clock)
    const before = commits()

    act(() => {
      for (let index = 0; index < 100; index += 1) {
        result.current.append(`t${index} `)
      }
    })
    expect(clock.requestFrame).toHaveBeenCalledTimes(1)
    expect(commits()).toBe(before)
    expect(result.current.text).toBe('')

    clock.tick()
    expect(commits()).toBe(before + 1)
    expect(result.current.text).toBe(Array.from({ length: 100 }, (_, index) => `t${index} `).join(''))
  })

  it('asks for a new frame only after the previous one ran', () => {
    const clock = createFrameClock()
    const { result } = renderBatched(clock)
    act(() => {
      result.current.append('a')
      result.current.append('b')
    })
    clock.tick()
    act(() => {
      result.current.append('c')
    })
    expect(clock.requestFrame).toHaveBeenCalledTimes(2)
    clock.tick()
    expect(result.current.text).toBe('abc')
  })

  it('ignores an empty token without asking for a frame', () => {
    const clock = createFrameClock()
    const { result } = renderBatched(clock)
    act(() => {
      result.current.append('')
    })
    expect(clock.requestFrame).not.toHaveBeenCalled()
  })

  it('reset clears the text and drops a buffered token and its frame', () => {
    const clock = createFrameClock()
    const { result } = renderBatched(clock)
    act(() => {
      result.current.append('first')
    })
    clock.tick()
    act(() => {
      result.current.append('lost')
      result.current.reset()
    })
    expect(clock.cancelFrame).toHaveBeenCalledTimes(1)
    expect(clock.pendingCount()).toBe(0)
    expect(result.current.text).toBe('')
    clock.tick()
    expect(result.current.text).toBe('')
  })

  it('cancels a pending frame on unmount', () => {
    const clock = createFrameClock()
    const { result, unmount } = renderBatched(clock)
    act(() => {
      result.current.append('late')
    })
    unmount()
    expect(clock.cancelFrame).toHaveBeenCalledTimes(1)
    expect(clock.pendingCount()).toBe(0)
  })

  it('keeps append and reset stable across renders', () => {
    const clock = createFrameClock()
    const { result } = renderBatched(clock)
    const { append, reset } = result.current
    act(() => {
      append('x')
    })
    clock.tick()
    expect(result.current.append).toBe(append)
    expect(result.current.reset).toBe(reset)
  })

  it('uses window.requestAnimationFrame by default', () => {
    const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 7)
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined)
    const { result, unmount } = renderHook(() => useRafBatchedText())
    act(() => {
      result.current.append('x')
    })
    expect(request).toHaveBeenCalledTimes(1)
    unmount()
    expect(cancel).toHaveBeenCalledWith(7)
    request.mockRestore()
    cancel.mockRestore()
  })
})
