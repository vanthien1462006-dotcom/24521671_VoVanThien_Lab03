import type { NextFunction, Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import { createVerifyFirebaseToken } from './verifyFirebaseToken.ts'

function run(authorization: string | undefined, verify: (token: string) => Promise<{ uid: string; name?: string }>) {
  const middleware = createVerifyFirebaseToken(verify)
  const headers: Record<string, string> = authorization === undefined ? {} : { authorization }
  const req = { headers, get: (name: string) => headers[name.toLowerCase()] } as unknown as Request
  const json = vi.fn()
  const status = vi.fn(() => ({ json }))
  const res = { status } as unknown as Response
  const next = vi.fn() as unknown as NextFunction & ReturnType<typeof vi.fn>
  return { req, res, next, status, json, done: middleware(req, res, next) }
}

describe('verifyFirebaseToken', () => {
  it('answers 401 for a missing header and never calls next or the verifier', async () => {
    const verify = vi.fn()
    const { status, json, next, done } = run(undefined, verify)
    await done
    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'Unauthorized' })
    expect(next).not.toHaveBeenCalled()
    expect(verify).not.toHaveBeenCalled()
  })

  it('answers 401 for a wrong scheme', async () => {
    const verify = vi.fn()
    const { status, next, done } = run('Basic abc123', verify)
    await done
    expect(status).toHaveBeenCalledWith(401)
    expect(next).not.toHaveBeenCalled()
    expect(verify).not.toHaveBeenCalled()
  })

  it('answers 401 for an empty token', async () => {
    const verify = vi.fn()
    for (const header of ['Bearer', 'Bearer ', 'Bearer    ']) {
      const { status, next, done } = run(header, verify)
      await done
      expect(status, header).toHaveBeenCalledWith(401)
      expect(next).not.toHaveBeenCalled()
    }
    expect(verify).not.toHaveBeenCalled()
  })

  it('answers 401 when the verifier rejects', async () => {
    const verify = vi.fn(() => Promise.reject(new Error('auth/id-token-expired')))
    const { status, json, next, done } = run('Bearer some.jwt.token', verify)
    await done
    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'Unauthorized' })
    expect(next).not.toHaveBeenCalled()
  })

  it('sets req.user and calls next once on success', async () => {
    const verify = vi.fn(() => Promise.resolve({ uid: 'uid-1', name: 'sample_user', email: 'a@example.com' }))
    const { req, next, status, done } = run('Bearer some.jwt.token', verify)
    await done
    expect(verify).toHaveBeenCalledWith('some.jwt.token')
    expect(req.user).toEqual({ uid: 'uid-1', name: 'sample_user' })
    expect(next).toHaveBeenCalledTimes(1)
    expect(status).not.toHaveBeenCalled()
  })

  it('accepts the Bearer scheme case-insensitively', async () => {
    const verify = vi.fn(() => Promise.resolve({ uid: 'uid-1' }))
    const { next, done } = run('bearer some.jwt.token', verify)
    await done
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('never logs the token', async () => {
    const spies = (['log', 'error', 'warn', 'info'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    )
    const verify = vi.fn(() => Promise.reject(new Error('bad')))
    await run('Bearer super.secret.token', verify).done
    for (const spy of spies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain('super.secret.token')
      spy.mockRestore()
    }
  })
})
