import { describe, expect, it, vi } from 'vitest'
import { SAMPLE_AI_LABEL, SAMPLE_SUMMARY_TEXT, createSampleTokenStream } from './sampleTokenStream.ts'
import type { StreamTimer } from './sampleTokenStream.ts'

/** A manual interval timer: `fire` runs the active callback once. */
function createFakeTimer() {
  let active: { id: number; callback: () => void; ms: number } | undefined
  let nextId = 1
  const timer: StreamTimer = {
    setInterval: vi.fn((callback: () => void, ms: number) => {
      active = { id: nextId, callback, ms }
      nextId += 1
      return active.id
    }),
    clearInterval: vi.fn((id: number) => {
      if (active?.id === id) {
        active = undefined
      }
    }),
  }
  return {
    timer,
    isRunning: () => active !== undefined,
    intervalMs: () => active?.ms,
    fire(times = 1) {
      for (let index = 0; index < times && active; index += 1) {
        active.callback()
      }
    },
  }
}

describe('createSampleTokenStream', () => {
  it('labels its text as sample output', () => {
    expect(SAMPLE_AI_LABEL).toBe('Sample AI text, not real model output')
    expect(SAMPLE_SUMMARY_TEXT.length).toBeGreaterThan(100)
  })

  it('emits the whole sample text in order, several tokens per tick, then finishes once and stops the timer', () => {
    const fake = createFakeTimer()
    const stream = createSampleTokenStream({ timer: fake.timer, tokensPerTick: 3, intervalMs: 40 })
    const tokens: string[] = []
    const onDone = vi.fn()
    stream.start({ onToken: (token) => tokens.push(token), onDone })

    expect(stream.running).toBe(true)
    expect(fake.intervalMs()).toBe(40)
    fake.fire()
    expect(tokens.length).toBe(3)

    fake.fire(10_000)
    expect(tokens.join('')).toBe(SAMPLE_SUMMARY_TEXT)
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(onDone).toHaveBeenCalledWith(SAMPLE_SUMMARY_TEXT)
    expect(fake.isRunning()).toBe(false)
    expect(stream.running).toBe(false)
  })

  it('stop ends the stream and clears the timer without calling onDone', () => {
    const fake = createFakeTimer()
    const stream = createSampleTokenStream({ timer: fake.timer })
    const onToken = vi.fn()
    const onDone = vi.fn()
    stream.start({ onToken, onDone })
    fake.fire()
    const seen = onToken.mock.calls.length

    stream.stop()
    expect(fake.timer.clearInterval).toHaveBeenCalledTimes(1)
    expect(fake.isRunning()).toBe(false)
    expect(stream.running).toBe(false)
    fake.fire(5)
    expect(onToken).toHaveBeenCalledTimes(seen)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('stop is safe before start and when called twice', () => {
    const fake = createFakeTimer()
    const stream = createSampleTokenStream({ timer: fake.timer })
    stream.stop()
    stream.start({ onToken: vi.fn(), onDone: vi.fn() })
    stream.stop()
    stream.stop()
    expect(fake.timer.clearInterval).toHaveBeenCalledTimes(1)
  })

  it('start while running restarts from the beginning with one timer', () => {
    const fake = createFakeTimer()
    const stream = createSampleTokenStream({ timer: fake.timer, tokensPerTick: 1 })
    const first: string[] = []
    stream.start({ onToken: (token) => first.push(token), onDone: vi.fn() })
    fake.fire(2)
    const second: string[] = []
    stream.start({ onToken: (token) => second.push(token), onDone: vi.fn() })
    expect(fake.timer.clearInterval).toHaveBeenCalledTimes(1)
    fake.fire()
    expect(first.length).toBe(2)
    expect(second.join('')).toBe(SAMPLE_SUMMARY_TEXT.split(/(?<=\s)/)[0])
  })

  it('accepts custom text', () => {
    const fake = createFakeTimer()
    const stream = createSampleTokenStream({ timer: fake.timer, text: 'one two three', tokensPerTick: 1 })
    const tokens: string[] = []
    stream.start({ onToken: (token) => tokens.push(token), onDone: vi.fn() })
    fake.fire(10)
    expect(tokens).toEqual(['one ', 'two ', 'three'])
  })
})
