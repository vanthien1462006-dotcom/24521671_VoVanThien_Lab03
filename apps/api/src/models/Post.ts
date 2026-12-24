import { model, Schema } from 'mongoose'
import type { InferSchemaType } from 'mongoose'

export const postSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    username: { type: String, required: true },
    caption: { type: String, required: true },
    mediaUrl: { type: String, required: true },
    /** One submit intent (Bonus 1). Absent on documents made before Bonus 1. */
    clientRequestId: { type: String },
    /** Set only by the audited moderation routes (Bonus 2). */
    moderatorVerified: { type: Boolean, default: false },
  },
  { timestamps: true },
)

// Unique only among documents that carry an id, so older documents without one stay valid.
postSchema.index(
  { clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } },
)
postSchema.index({ createdAt: -1 })

export type PostDocument = InferSchemaType<typeof postSchema>

export const PostModel = model('Post', postSchema)
