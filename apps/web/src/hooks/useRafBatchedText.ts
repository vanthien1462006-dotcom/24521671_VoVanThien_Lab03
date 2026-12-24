import { startTransition, useCallback, useEffect, useRef, useState } from 'react'

export interface FrameScheduler {
  requestFrame?: (callback: FrameRequestCallback) => number
  cancelFrame?: (id: number) => void
}

export interface RafBatchedText {
  text: string
  /** Buffers a token; the buffer is committed once in the next animation frame. */
  append: (token: string) => void
  /** Clears the text, the buffer and any pending frame. */
  reset: () => void
}

/**
 * Collects streamed tokens and commits them at most once per animation frame, inside
 * `startTransition`, so a burst of tokens costs one React commit and input stays responsive (INP).
 * Unmount cancels the pending frame.
 */
export function useRafBatchedText(scheduler: FrameScheduler = {}): RafBatchedText {
  // The scheduler is read once, so append and reset keep the same identity for the component's life.
  const [frames] = useState(() => ({
    request: scheduler.requestFrame ?? ((callback: FrameRequestCallback) => window.requestAnimationFrame(callback)),
    cancel: scheduler.cancelFrame ?? ((id: number) => window.cancelAnimationFrame(id)),
  }))
  const [text, setText] = useState('')
  const buffer = useRef('')
  const frameId = useRef<number | null>(null)

  const flush = useCallback(() => {
    frameId.current = null
    const chunk = buffer.current
    buffer.current = ''
    if (chunk !== '') {
      startTransition(() => {
        setText((previous) => previous + chunk)
      })
    }
  }, [])

  const append = useCallback(
    (token: string) => {
      if (token === '') {
        return
      }
      buffer.current += token
      if (frameId.current === null) {
        frameId.current = frames.request(flush)
      }
    },
    [flush, frames],
  )

  const cancelPending = useCallback(() => {
    if (frameId.current !== null) {
      frames.cancel(frameId.current)
      frameId.current = null
    }
    buffer.current = ''
  }, [frames])

  const reset = useCallback(() => {
    cancelPending()
    setText('')
  }, [cancelPending])

  useEffect(() => cancelPending, [cancelPending])

  return { text, append, reset }
}
