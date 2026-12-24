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
  const create = vi.fn<MatchesRepository['create']>((input: NewMatch) => Promise.resolve(record(input.matchday, input)))
  const listNewest = vi.fn<MatchesRepository['listNewest']>(() => Promise.resolve(initial))
  return { repository: { create, listNewest } satisfies MatchesRepository, create, listNewest }
}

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
    expect(create).toHaveBeenCalledWith({ ...validBody, playedAt: new Date(validBody.playedAt) })
    expect(await response.json()).toMatchObject({ _id: 'match-8', matchday: 8, result: 'L', playedAt: validBody.playedAt })
  })

  it('answers 409 when the matchday already exists', async () => {
    const { repository, create } = fakeRepository()
    create.mockRejectedValueOnce(new DuplicateMatchdayError())
    const url = await start(repository)
    expect((await post(url, validBody)).status).toBe(409)
  })
})
