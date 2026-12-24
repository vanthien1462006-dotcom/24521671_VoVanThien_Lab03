import { Router } from 'express'
import type { RequestHandler } from 'express'
import * as z from 'zod/v4'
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
  create(input: NewMatch): Promise<MatchRecord>
  listNewest(limit: number): Promise<MatchRecord[]>
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && Reflect.get(error, 'code') === 11000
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
        })
        return {
          _id: doc._id,
          matchday: doc.matchday,
          opponent: doc.opponent,
          result: input.result,
          goalsFor: doc.goalsFor,
          goalsAgainst: doc.goalsAgainst,
          playedAt: doc.playedAt,
          createdAt: doc.createdAt,
          updatedAt: doc.updatedAt,
        }
      } catch (error) {
        throw isDuplicateKey(error) ? new DuplicateMatchdayError() : error
      }
    },
    async listNewest(limit) {
      const docs = await matchModel.find().sort({ matchday: -1 }).limit(limit).lean()
      return docs.map((doc) => ({
        _id: doc._id,
        matchday: doc.matchday,
        opponent: doc.opponent,
        result: createMatchSchema.shape.result.parse(doc.result),
        goalsFor: doc.goalsFor,
        goalsAgainst: doc.goalsAgainst,
        playedAt: doc.playedAt,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      }))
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
    try {
      // Only the validated fields are stored; the body is never spread into the document.
      const created = await repository.create({
        matchday: input.matchday,
        opponent: input.opponent,
        result: input.result,
        goalsFor: input.goalsFor,
        goalsAgainst: input.goalsAgainst,
        playedAt: new Date(input.playedAt),
      })
      res.status(201).json(serialize(created))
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
