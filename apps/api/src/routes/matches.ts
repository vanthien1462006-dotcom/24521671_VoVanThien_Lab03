import { Router } from 'express'
import type { RequestHandler } from 'express'
import * as z from 'zod/v4'
import { ClientRequestIdSchema, createIdempotently, isDuplicateKeyError } from '../lib/idempotency.ts'
import { MatchModel } from '../models/Match.ts'

export const MATCH_LIST_LIMIT = 100

/** `MatchResult` without `_id`, with the score refinement (TASK_DECOMPOSITION.md 12.2). */
export const createMatchSchema = z
  .object({
    matchday: z.number().int().min(1),
    opponent: z.string().min(1).max(60),
    result: z.enum(['W', 'D', 'L']),
    goalsFor: z.number().int().min(0),
    goalsAgainst: z.number().int().min(0),
    playedAt: z.iso.datetime(),
    clientRequestId: ClientRequestIdSchema.optional(),
  })
  .refine(
    ({ result, goalsFor, goalsAgainst }) =>
      result === 'W' ? goalsFor > goalsAgainst : result === 'D' ? goalsFor === goalsAgainst : goalsFor < goalsAgainst,
    { message: 'The result does not match the score', path: ['result'] },
  )

export interface NewMatch {
  matchday: number
  opponent: string
  result: 'W' | 'D' | 'L'
  goalsFor: number
  goalsAgainst: number
  playedAt: Date
  /** The verified uid of the caller; stored, never serialized. */
  recordedByUid?: string
  clientRequestId?: string
}

export interface MatchRecord extends NewMatch {
  _id: { toString(): string }
  createdAt: Date
  updatedAt: Date
}

/** Thrown by a repository when the matchday is already stored. */
export class DuplicateMatchdayError extends Error {
  readonly status = 409

  constructor() {
    super('The matchday is already recorded')
    this.name = 'DuplicateMatchdayError'
  }
}

/** The storage the routes need. Tests inject a fake; production uses the Mongoose model. */
export interface MatchesRepository {
  /**
   * Rejects with `DuplicateMatchdayError` when the matchday is taken, and with the raw
   * duplicate-key error (code 11000) when the clientRequestId is taken.
   */
  create(input: NewMatch): Promise<MatchRecord>
  listNewest(limit: number): Promise<MatchRecord[]>
  findByClientRequestId(clientRequestId: string): Promise<MatchRecord | null>
}

function clashesOnClientRequestId(error: unknown): boolean {
  const keyPattern: unknown = typeof error === 'object' && error !== null ? Reflect.get(error, 'keyPattern') : undefined
  return typeof keyPattern === 'object' && keyPattern !== null && 'clientRequestId' in keyPattern
}

interface StoredMatch {
  _id: { toString(): string }
  matchday: number
  opponent: string
  result: string
  goalsFor: number
  goalsAgainst: number
  playedAt: Date
  recordedByUid?: string | null
  clientRequestId?: string | null
  createdAt: Date
  updatedAt: Date
}

function toRecord(doc: StoredMatch): MatchRecord {
  return {
    _id: doc._id,
    matchday: doc.matchday,
    opponent: doc.opponent,
    result: createMatchSchema.shape.result.parse(doc.result),
    goalsFor: doc.goalsFor,
    goalsAgainst: doc.goalsAgainst,
    playedAt: doc.playedAt,
    ...(typeof doc.recordedByUid === 'string' ? { recordedByUid: doc.recordedByUid } : {}),
    ...(typeof doc.clientRequestId === 'string' ? { clientRequestId: doc.clientRequestId } : {}),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }
}

export function createMongoMatchesRepository(matchModel: typeof MatchModel = MatchModel): MatchesRepository {
  return {
    async create(input) {
      try {
        const doc = await matchModel.create({
          matchday: input.matchday,
          opponent: input.opponent,
          result: input.result,
          goalsFor: input.goalsFor,
          goalsAgainst: input.goalsAgainst,
          playedAt: input.playedAt,
          ...(input.recordedByUid === undefined ? {} : { recordedByUid: input.recordedByUid }),
          ...(input.clientRequestId === undefined ? {} : { clientRequestId: input.clientRequestId }),
        })
        return toRecord(doc)
      } catch (error) {
        if (isDuplicateKeyError(error) && !clashesOnClientRequestId(error)) {
          throw new DuplicateMatchdayError()
        }
        throw error
      }
    },
    async listNewest(limit) {
      const docs = await matchModel.find().sort({ matchday: -1 }).limit(limit).lean()
      return docs.map(toRecord)
    },
    async findByClientRequestId(clientRequestId) {
      const doc = await matchModel.findOne({ clientRequestId }).lean()
      return doc ? toRecord(doc) : null
    },
  }
}

function serialize(match: MatchRecord) {
  return {
    _id: match._id.toString(),
    matchday: match.matchday,
    opponent: match.opponent,
    result: match.result,
    goalsFor: match.goalsFor,
    goalsAgainst: match.goalsAgainst,
    playedAt: match.playedAt.toISOString(),
    createdAt: match.createdAt.toISOString(),
    updatedAt: match.updatedAt.toISOString(),
    ...(match.clientRequestId === undefined ? {} : { clientRequestId: match.clientRequestId }),
  }
}

export interface MatchesRouterOptions {
  verifyToken: RequestHandler
  repository: MatchesRepository
}

export function createMatchesRouter({ verifyToken, repository }: MatchesRouterOptions): Router {
  const router = Router()

  router.get('/api/v2/matches', async (_req, res) => {
    const matches = await repository.listNewest(MATCH_LIST_LIMIT)
    const newestFirst = [...matches].sort((a, b) => b.matchday - a.matchday).slice(0, MATCH_LIST_LIMIT)
    res.json(newestFirst.map(serialize))
  })

  router.post('/api/v2/matches', verifyToken, async (req, res) => {
    const input = createMatchSchema.parse(req.body)
    const recordedByUid = req.user?.uid
    if (recordedByUid === undefined) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    const { clientRequestId } = input
    try {
      const outcome = await createIdempotently({
        clientRequestId,
        ownerUid: recordedByUid,
        ownerOf: (match: MatchRecord) => match.recordedByUid ?? '',
        find: (id) => repository.findByClientRequestId(id),
        // A lost race may surface as either unique index; the lookup tells them apart.
        isDuplicate: (error) => error instanceof DuplicateMatchdayError || isDuplicateKeyError(error),
        // Only the validated fields are stored; the body is never spread into the document.
        create: () =>
          repository.create({
            matchday: input.matchday,
            opponent: input.opponent,
            result: input.result,
            goalsFor: input.goalsFor,
            goalsAgainst: input.goalsAgainst,
            playedAt: new Date(input.playedAt),
            recordedByUid,
            ...(clientRequestId === undefined ? {} : { clientRequestId }),
          }),
      })
      if (outcome.status === 409) {
        res.status(409).json({ error: 'Request id already used' })
        return
      }
      res.status(outcome.status).json(serialize(outcome.record))
    } catch (error) {
      if (error instanceof DuplicateMatchdayError) {
        res.status(409).json({ error: 'Matchday already recorded' })
        return
      }
      throw error
    }
  })

  return router
}
