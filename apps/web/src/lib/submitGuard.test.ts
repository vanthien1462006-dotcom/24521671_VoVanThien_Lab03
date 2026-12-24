import { describe, expect, it, vi } from 'vitest'
import { createSubmitGuard } from './submitGuard.ts'

const ID_A = '0f8fad5b-d9cb-469f-a165-70867728950e'
const ID_B = '7c9e6679-7425-40de-944b-e07fc1f90ae7'

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

describe('createSubmitGuard', () => {
  it('runs the work once for two calls with one clientRequestId and gives both the same result', async () => {
    const guard = createSubmitGuard()
    const gate = deferred<string>()
    const work = vi.fn(() => gate.promise)
    const first = guard.run(ID_A, work)
    const second = guard.run(ID_A, work)
    expect(work).toHaveBeenCalledTimes(1)
    expect(guard.isRunning(ID_A)).toBe(true)
    gate.resolve('done')
    await expect(first).resolves.toBe('done')
    await expect(second).resolves.toBe('done')
  })

  it('runs a second clientRequestId in parallel', () => {
    const guard = createSubmitGuard()
    const work = vi.fn(() => new Promise<void>(() => undefined))
    void guard.run(ID_A, work)
    void guard.run(ID_B, work)
    expect(work).toHaveBeenCalledTimes(2)
    expect(guard.isRunning(ID_A)).toBe(true)
    expect(guard.isRunning(ID_B)).toBe(true)
  })

  it('releases after success', async () => {
    const guard = createSubmitGuard()
    await guard.run(ID_A, () => Promise.resolve())
    expect(guard.isRunning(ID_A)).toBe(false)
    const work = vi.fn(() => Promise.resolve())
    await guard.run(ID_A, work)
    expect(work).toHaveBeenCalledTimes(1)
  })

  it('releases after failure and passes the error on', async () => {
    const guard = createSubmitGuard()
    const failure = new Error('boom')
    await expect(guard.run(ID_A, () => Promise.reject(failure))).rejects.toBe(failure)
    expect(guard.isRunning(ID_A)).toBe(false)
  })

  it('releases after an abort', async () => {
    const guard = createSubmitGuard()
    const abort = new DOMException('Aborted', 'AbortError')
    await expect(guard.run(ID_A, () => Promise.reject(abort))).rejects.toBe(abort)
    expect(guard.isRunning(ID_A)).toBe(false)
  })

  it('releases when the work throws synchronously', async () => {
    const guard = createSubmitGuard()
    await expect(
      guard.run(ID_A, () => {
        throw new Error('sync')
      }),
    ).rejects.toThrow('sync')
    expect(guard.isRunning(ID_A)).toBe(false)
  })
})
