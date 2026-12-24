import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.ts'
import { MatchModel, matchSchema } from '../models/Match.ts'
import { createMatchesRouter, DuplicateMatchdayError } from './matches.ts'
import type { MatchRecord, MatchesRepository, NewMatch } from './matches.ts'

class FakeObjectId {
  readonly hex: string

  constructor(hex: string) {
    this.hex = hex
  }

  toString(): string {
    return this.hex
  }
}

const validBody = {
  matchday: 8,
  opponent: 'Riverside (sample)',
  result: 'L',
  goalsFor: 0,
  goalsAgainst: 1,
  playedAt: '2026-09-19T14:00:00.000Z',
}

function record(matchday: number, input: Partial<NewMatch> = {}): MatchRecord {
  const at = new Date(Date.UTC(2026, 8, matchday))
  return {
    _id: new FakeObjectId(`match-${matchday}`),
    matchday,
    opponent: 'Opponent (sample)',
    result: 'D',
    goalsFor: 1,
    goalsAgainst: 1,
    playedAt: at,
    createdAt: at,
    updatedAt: at,
    ...input,
  }
}

function fakeRepository(initial: MatchRecord[] = []) {
  const stored: MatchRecord[] = []
  const create = vi.fn<MatchesRepository['create']>((input: NewMatch) => {
    if (stored.some((item) => item.matchday === input.matchday)) {
      return Promise.reject(new DuplicateMatchdayError())
    }
    const created = record(input.matchday, input)
    stored.push(created)
    return Promise.resolve(created)
  })
  const listNewest = vi.fn<MatchesRepository['listNewest']>(() => Promise.resolve(initial))
  const findByClientRequestId = vi.fn<MatchesRepository['findByClientRequestId']>((id: string) =>
    Promise.resolve(stored.find((item) => item.clientRequestId === id) ?? null),
  )
  const repository = { create, listNewest, findByClientRequestId } satisfies MatchesRepository
  return { repository, create, listNewest, findByClientRequestId, stored }
}

const REQUEST_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const OTHER_REQUEST_ID = '16fd2706-8baf-433b-82eb-8c7fada847da'

const closers: Array<() => Promise<void>> = []

async function start(repository: MatchesRepository): Promise<string> {
  const verify = createVerifyFirebaseToken((token) =>
    token === 'good-token' ? Promise.resolve({ uid: 'uid-1', name: 'admin_user' }) : Promise.reject(new Error('bad')),
  )
  const app = createApp({ registerRoutes: (instance) => instance.use(createMatchesRouter({ verifyToken: verify, repository })) })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v2/matches`
}

function post(url: string, body: unknown, token: string | undefined = 'good-token') {
  return fetch(url, {
    method: 'POST',
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('Match model', () => {
  it('accepts a complete document and requires every field', () => {
    expect(new MatchModel({ ...validBody, playedAt: new Date(validBody.playedAt) }).validateSync()).toBeUndefined()
    for (const key of ['matchday', 'opponent', 'result', 'goalsFor', 'goalsAgainst', 'playedAt'] as const) {
      const copy: Record<string, unknown> = { ...validBody }
      delete copy[key]
      expect(new MatchModel(copy).validateSync()?.errors[key], key).toBeDefined()
    }
  })

  it('rejects a result letter outside W, D and L', () => {
    expect(new MatchModel({ ...validBody, result: 'X' }).validateSync()?.errors.result).toBeDefined()
  })

  it('has timestamps, a unique matchday and a newest-first matchday index', () => {
    expect(matchSchema.get('timestamps')).toBe(true)
    expect(matchSchema.path('matchday').options.unique).toBe(true)
    expect(matchSchema.indexes()).toContainEqual([{ matchday: -1 }, expect.anything()])
  })
})

describe('GET /api/v2/matches', () => {
  it('is public and returns matches newest matchday first with string ids and ISO dates', async () => {
    const { repository } = fakeRepository([record(2), record(5), record(3)])
    const url = await start(repository)
    const response = await fetch(url)
    expect(response.status).toBe(200)
    const body = (await response.json()) as Array<{ _id: string; matchday: number; playedAt: string }>
    expect(body.map((match) => match.matchday)).toEqual([5, 3, 2])
    expect(body[0]).toMatchObject({ _id: 'match-5', playedAt: new Date(Date.UTC(2026, 8, 5)).toISOString() })
  })
})

describe('POST /api/v2/matches', () => {
  it('answers 401 without a token or with a bad one, and stores nothing', async () => {
    const { repository, create } = fakeRepository()
    const url = await start(repository)
    expect((await post(url, validBody, '')).status).toBe(401)
    expect((await post(url, validBody, 'bad-token')).status).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })

  it('answers 400 for invalid input, including a result that contradicts the score', async () => {
    const { repository, create } = fakeRepository()
    const url = await start(repository)
    for (const bad of [
      { ...validBody, result: 'W' },
      { ...validBody, matchday: 0 },
      { ...validBody, opponent: '' },
      { ...validBody, playedAt: 'yesterday' },
      { matchday: 8 },
    ]) {
      expect((await post(url, bad)).status, JSON.stringify(bad)).toBe(400)
    }
    expect(create).not.toHaveBeenCalled()
  })

  it('answers 201 with the stored match and passes only the known fields to storage', async () => {
    const { repository, create } = fakeRepository()
    const url = await start(repository)
    const response = await post(url, { ...validBody, _id: 'chosen-id', admin: true })
    expect(response.status).toBe(201)
    expect(create).toHaveBeenCalledWith({ ...validBody, playedAt: new Date(validBody.playedAt), recordedByUid: 'uid-1' })
    expect(await response.json()).toMatchObject({ _id: 'match-8', matchday: 8, result: 'L', playedAt: validBody.playedAt })
  })

  it('answers 409 when the matchday already exists', async () => {
    const { repository, create } = fakeRepository()
    create.mockRejectedValueOnce(new DuplicateMatchdayError())
    const url = await start(repository)
    expect((await post(url, validBody)).status).toBe(409)
  })
})

describe('POST /api/v2/matches with clientRequestId', () => {
  it('answers 201 first, then 200 with the same match, and inserts once', async () => {
    const { repository, create } = fakeRepository()
    const url = await start(repository)
    const body = { ...validBody, clientRequestId: REQUEST_ID }
    const first = await post(url, body)
    expect(first.status).toBe(201)
    const firstBody = (await first.json()) as Record<string, unknown>
    expect(firstBody.clientRequestId).toBe(REQUEST_ID)
    expect(firstBody).not.toHaveProperty('recordedByUid')
    const second = await post(url, body)
    expect(second.status).toBe(200)
    expect(await second.json()).toEqual(firstBody)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('answers 200 with the stored match when the insert loses a duplicate-key race', async () => {
    const { repository, create, findByClientRequestId } = fakeRepository()
    const winner = record(8, { recordedByUid: 'uid-1', clientRequestId: REQUEST_ID })
    findByClientRequestId.mockResolvedValueOnce(null).mockResolvedValueOnce(winner)
    create.mockRejectedValueOnce(Object.assign(new Error('E11000 duplicate key'), { code: 11000 }))
    const url = await start(repository)
    const response = await post(url, { ...validBody, clientRequestId: REQUEST_ID })
    expect(response.status).toBe(200)
    expect(((await response.json()) as { _id: string })._id).toBe('match-8')
  })

  it('answers 200 when the race surfaces as a duplicate matchday but the id is stored', async () => {
    const { repository, create, findByClientRequestId } = fakeRepository()
    const winner = record(8, { recordedByUid: 'uid-1', clientRequestId: REQUEST_ID })
    findByClientRequestId.mockResolvedValueOnce(null).mockResolvedValueOnce(winner)
    create.mockRejectedValueOnce(new DuplicateMatchdayError())
    const url = await start(repository)
    expect((await post(url, { ...validBody, clientRequestId: REQUEST_ID })).status).toBe(200)
  })

  it('answers 409 when another user already used the clientRequestId', async () => {
    const { repository, create, stored } = fakeRepository()
    stored.push(record(3, { recordedByUid: 'uid-other', clientRequestId: REQUEST_ID }))
    const url = await start(repository)
    const response = await post(url, { ...validBody, clientRequestId: REQUEST_ID })
    expect(response.status).toBe(409)
    expect(await response.text()).not.toContain('uid-other')
    expect(create).not.toHaveBeenCalled()
  })

  it('still answers 409 for a recorded matchday sent with a different clientRequestId', async () => {
    const { repository, create } = fakeRepository()
    const url = await start(repository)
    expect((await post(url, { ...validBody, clientRequestId: REQUEST_ID })).status).toBe(201)
    const response = await post(url, { ...validBody, clientRequestId: OTHER_REQUEST_ID })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'Matchday already recorded' })
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('answers 400 for a clientRequestId that is not a UUID', async () => {
    const { repository, create } = fakeRepository()
    const url = await start(repository)
    expect((await post(url, { ...validBody, clientRequestId: 'again' })).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it('behaves as before without a clientRequestId', async () => {
    const { repository, findByClientRequestId } = fakeRepository()
    const url = await start(repository)
    expect((await post(url, validBody)).status).toBe(201)
    expect((await post(url, validBody)).status).toBe(409)
    expect(findByClientRequestId).not.toHaveBeenCalled()
  })
})
