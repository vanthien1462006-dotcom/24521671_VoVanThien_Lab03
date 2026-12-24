import { model, Schema } from 'mongoose'
import type { InferSchemaType } from 'mongoose'

/** One result of the sample season. Field rules match `MatchResult` in the web app (TASK_DECOMPOSITION.md 12.2). */
export const matchSchema = new Schema(
  {
    matchday: { type: Number, required: true, min: 1, unique: true },
    opponent: { type: String, required: true, minlength: 1, maxlength: 60 },
    result: { type: String, required: true, enum: ['W', 'D', 'L'] },
    goalsFor: { type: Number, required: true, min: 0 },
    goalsAgainst: { type: Number, required: true, min: 0 },
    playedAt: { type: Date, required: true },
  },
  { timestamps: true },
)

matchSchema.index({ matchday: -1 })

export type MatchDocument = InferSchemaType<typeof matchSchema>

export const MatchModel = model('Match', matchSchema)
