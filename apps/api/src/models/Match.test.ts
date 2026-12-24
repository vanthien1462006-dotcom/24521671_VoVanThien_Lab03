import { describe, expect, it } from 'vitest'
import { MatchModel, matchSchema } from './Match.ts'

const valid = {
  matchday: 1,
  opponent: 'Sample Rovers',
  result: 'L',
  goalsFor: 0,
  goalsAgainst: 2,
  playedAt: new Date('2026-08-15T14:00:00.000Z'),
}

describe('Match model', () => {
  it('accepts a complete document without clientRequestId', () => {
    const doc = new MatchModel(valid)
    expect(doc.validateSync()).toBeUndefined()
    expect(doc.get('clientRequestId')).toBeUndefined()
  })

  it('stores a clientRequestId as a string', () => {
    const id = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
    const doc = new MatchModel({ ...valid, clientRequestId: id })
    expect(doc.validateSync()).toBeUndefined()
    expect(doc.get('clientRequestId')).toBe(id)
  })

  it('stores the optional uid of the user who recorded the match', () => {
    const doc = new MatchModel({ ...valid, recordedByUid: 'uid-1' })
    expect(doc.validateSync()).toBeUndefined()
    expect(doc.get('recordedByUid')).toBe('uid-1')
  })

  it('has a unique index on clientRequestId limited to documents that have one', () => {
    const index = matchSchema.indexes().find(([fields]) => JSON.stringify(fields) === JSON.stringify({ clientRequestId: 1 }))
    expect(index).toBeDefined()
    expect(index?.[1]).toMatchObject({
      unique: true,
      partialFilterExpression: { clientRequestId: { $type: 'string' } },
    })
  })

  it('keeps the unique matchday rule and the matchday index', () => {
    expect(matchSchema.path('matchday').options.unique).toBe(true)
    const indexes = matchSchema.indexes()
    expect(indexes.some(([fields]) => JSON.stringify(fields) === JSON.stringify({ matchday: -1 }))).toBe(true)
  })
})
