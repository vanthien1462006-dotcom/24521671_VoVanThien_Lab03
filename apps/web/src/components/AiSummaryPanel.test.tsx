import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FrameScheduler } from '../hooks/useRafBatchedText.ts'
import type { StreamTimer } from '../lib/sampleTokenStream.ts'
import { AiSummaryPanel } from './AiSummaryPanel.tsx'

function createClocks() {
  let interval: { id: number; callback: () => void } | undefined
  let nextId = 1
  const frames = new Map<number, FrameRequestCallback>()
  const timer: StreamTimer = {
    setInterval: vi.fn((callback: () => void) => {
      interval = { id: nextId, callback }
      nextId += 1
      return interval.id
    }),
    clearInterval: vi.fn((id: number) => {
      if (interval?.id === id) {
        interval = undefined
      }
    }),
  }
  const scheduler: Required<FrameScheduler> = {
    requestFrame: vi.fn((callback: FrameRequestCallback) => {
      const id = nextId
      nextId += 1
      frames.set(id, callback)
      return id
    }),
    cancelFrame: vi.fn((id: number) => {
      frames.delete(id)
    }),
  }
  return {
    timer,
    scheduler,
    intervalRunning: () => interval !== undefined,
    pendingFrames: () => frames.size,
    /** One stream tick followed by one animation frame. */
    step(times = 1) {
      for (let index = 0; index < times; index += 1) {
        act(() => {
          interval?.callback()
        })
        const callbacks = [...frames.values()]
        frames.clear()
        act(() => {
          for (const callback of callbacks) {
            callback(16)
          }
        })
      }
    },
  }
}

function renderPanel() {
  const clocks = createClocks()
  const view = render(
    <StrictMode>
      <AiSummaryPanel timer={clocks.timer} frames={clocks.scheduler} />
    </StrictMode>,
  )
  return { ...view, clocks }
}

const text = () => screen.getByTestId('ai-summary-text')

afterEach(() => {
  cleanup()
})

describe('AiSummaryPanel', () => {
  it('is a labelled region that says its text is sample output', () => {
    renderPanel()
    const region = screen.getByRole('region', { name: 'AI summary' })
    expect(region.textContent).toContain('Sample AI text, not real model output')
    expect(region.querySelector('div')).toBeNull()
  })

  it('has typed Start and Stop buttons; Stop is unavailable while idle', () => {
    renderPanel()
    const start = screen.getByRole('button', { name: 'Start sample summary' })
    const stop = screen.getByRole('button', { name: 'Stop' })
    expect(start.getAttribute('type')).toBe('button')
    expect(stop.getAttribute('type')).toBe('button')
    expect(start.getAttribute('aria-disabled')).toBe('false')
    expect(stop.getAttribute('aria-disabled')).toBe('true')
  })

  it('streams text with aria-busy, then clears busy and announces only the final text', () => {
    const { clocks } = renderPanel()
    const status = screen.getByRole('status')
    fireEvent.click(screen.getByRole('button', { name: 'Start sample summary' }))

    expect(text().getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('button', { name: 'Stop' }).getAttribute('aria-disabled')).toBe('false')
    clocks.step()
    expect(text().textContent).not.toBe('')
    expect(status.textContent).toBe('')

    clocks.step(200)
    expect(clocks.intervalRunning()).toBe(false)
    expect(text().getAttribute('aria-busy')).toBe('false')
    expect(text().textContent).toContain('This is a sample summary')
    expect(status.textContent).toContain('This is a sample summary')
  })

  it('Stop ends the stream and its timer, keeps the partial text, and announces the stop', () => {
    const { clocks } = renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Start sample summary' }))
    clocks.step(2)
    const partial = text().textContent

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(clocks.intervalRunning()).toBe(false)
    expect(clocks.pendingFrames()).toBe(0)
    expect(text().getAttribute('aria-busy')).toBe('false')
    clocks.step(5)
    expect(text().textContent).toBe(partial)
    expect(screen.getByRole('status').textContent).toBe('Sample summary stopped.')
  })

  it('ignores Start while streaming and keeps focus on the pressed button', () => {
    const { clocks } = renderPanel()
    const start = screen.getByRole('button', { name: 'Start sample summary' })
    start.focus()
    fireEvent.click(start)
    fireEvent.click(start)
    expect(clocks.timer.setInterval).toHaveBeenCalledTimes(1)
    expect(start.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(start)
  })

  it('Start again clears the old text and the old announcement', () => {
    const { clocks } = renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Start sample summary' }))
    clocks.step(200)
    fireEvent.click(screen.getByRole('button', { name: 'Start sample summary' }))
    expect(text().textContent).toBe('')
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('stops the timer on unmount', () => {
    const { clocks, unmount } = renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Start sample summary' }))
    unmount()
    expect(clocks.intervalRunning()).toBe(false)
  })
})
