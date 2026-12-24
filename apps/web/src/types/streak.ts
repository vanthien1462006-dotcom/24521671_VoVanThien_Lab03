import * as z from 'zod/v4'

/** One match of the sample season, as the matches API and the realtime channel send it. */
export const MatchResultSchema = z
  .object({
    _id: z.string().min(1),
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

export type MatchResult = z.infer<typeof MatchResultSchema>

export const MatchListSchema = z.array(MatchResultSchema)

export const StandingRowSchema = z.object({
  team: z.string().min(1),
  played: z.number().int().min(0),
  points: z.number().int().min(0),
  position: z.number().int().min(1),
})

export type StandingRow = z.infer<typeof StandingRowSchema>

export const StandingsSnapshotSchema = z
  .object({
    matchday: z.number().int(),
    rows: z.array(StandingRowSchema),
  })
  .refine(({ rows }) => new Set(rows.map((row) => row.position)).size === rows.length, {
    message: 'Positions must be unique',
    path: ['rows'],
  })

export type StandingsSnapshot = z.infer<typeof StandingsSnapshotSchema>
