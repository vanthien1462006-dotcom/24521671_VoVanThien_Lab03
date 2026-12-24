import { describe, expect, it, vi } from 'vitest'
import { ClientRequestIdSchema, createIdempotently, isDuplicateKeyError } from './idempotency.ts'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

interface Rec {
  id: string
  owner: string
}

function deps(stored: Rec | null = null) {
  const find = vi.fn<(id: string) => Promise<Rec | null>>(() => Promise.resolve(stored))
  const create = vi.fn(() => Promise.resolve<Rec>({ id: 'new', owner: 'uid-a' }))
  return { find, create, ownerOf: (record: Rec) => record.owner }
}

describe('ClientRequestIdSchema', () => {
  it('accepts a UUID and rejects anything else', () => {
    expect(ClientRequestIdSchema.safeParse(ID).success).toBe(true)
    for (const bad of ['', 'abc', 42, `${ID}x`, null]) {
      expect(ClientRequestIdSchema.safeParse(bad).success, String(bad)).toBe(false)
    }
  })
})

describe('isDuplicateKeyError', () => {
  it('is true only for code 11000', () => {
    expect(isDuplicateKeyError({ code: 11000 })).toBe(true)
    expect(isDuplicateKeyError({ code: 11001 })).toBe(false)
    expect(isDuplicateKeyError(new Error('x'))).toBe(false)
    expect(isDuplicateKeyError(null)).toBe(false)
  })
})

describe('createIdempotently', () => {
  it('creates with 201 and never looks up when there is no clientRequestId', async () => {
    const d = deps()
    const outcome = await createIdempotently({ ...d, clientRequestId: undefined, ownerUid: 'uid-a' })
    expect(outcome).toEqual({ status: 201, record: { id: 'new', owner: 'uid-a' } })
    expect(d.find).not.toHaveBeenCalled()
  })

  it('creates with 201 when the id is new', async () => {
    const d = deps()
    const outcome = await createIdempotently({ ...d, clientRequestId: ID, ownerUid: 'uid-a' })
    expect(outcome.status).toBe(201)
    expect(d.find).toHaveBeenCalledWith(ID)
    expect(d.create).toHaveBeenCalledTimes(1)
  })

  it('returns the stored record with 200 for a repeat from the same owner, without creating', async () => {
    const d = deps({ id: 'old', owner: 'uid-a' })
    const outcome = await createIdempotently({ ...d, clientRequestId: ID, ownerUid: 'uid-a' })
    expect(outcome).toEqual({ status: 200, record: { id: 'old', owner: 'uid-a' } })
    expect(d.create).not.toHaveBeenCalled()
  })

  it('answers 409 for a repeat from another owner', async () => {
    const d = deps({ id: 'old', owner: 'uid-b' })
    expect(await createIdempotently({ ...d, clientRequestId: ID, ownerUid: 'uid-a' })).toEqual({ status: 409 })
    expect(d.create).not.toHaveBeenCalled()
  })

  it('returns the race winner with 200 when the insert loses with a duplicate-key error', async () => {
    const d = deps()
    d.find.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'winner', owner: 'uid-a' })
    d.create.mockRejectedValueOnce(Object.assign(new Error('E11000'), { code: 11000 }))
    const outcome = await createIdempotently({ ...d, clientRequestId: ID, ownerUid: 'uid-a' })
    expect(outcome).toEqual({ status: 200, record: { id: 'winner', owner: 'uid-a' } })
  })

  it('answers 409 when another owner won the race', async () => {
    const d = deps()
    d.find.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'winner', owner: 'uid-b' })
    d.create.mockRejectedValueOnce({ code: 11000 })
    expect(await createIdempotently({ ...d, clientRequestId: ID, ownerUid: 'uid-a' })).toEqual({ status: 409 })
  })

  it('rethrows a duplicate error when no record holds the id (another unique key clashed)', async () => {
    const d = deps()
    const clash = { code: 11000 }
    d.create.mockRejectedValueOnce(clash)
    await expect(createIdempotently({ ...d, clientRequestId: ID, ownerUid: 'uid-a' })).rejects.toBe(clash)
  })

  it('rethrows other errors untouched', async () => {
    const d = deps()
    const failure = new Error('db down')
    d.create.mockRejectedValueOnce(failure)
    await expect(createIdempotently({ ...d, clientRequestId: ID, ownerUid: 'uid-a' })).rejects.toBe(failure)
    expect(d.find).toHaveBeenCalledTimes(1)
  })

  it('uses a custom duplicate test', async () => {
    class Clash extends Error {}
    const d = deps()
    d.find.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'winner', owner: 'uid-a' })
    d.create.mockRejectedValueOnce(new Clash())
    const outcome = await createIdempotently({
      ...d,
      clientRequestId: ID,
      ownerUid: 'uid-a',
      isDuplicate: (error) => error instanceof Clash,
    })
    expect(outcome.status).toBe(200)
  })
})
