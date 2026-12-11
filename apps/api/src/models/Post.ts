import { model, Schema } from 'mongoose'
import type { InferSchemaType } from 'mongoose'

export const postSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    username: { type: String, required: true },
    caption: { type: String, required: true },
    mediaUrl: { type: String, required: true },
  },
  { timestamps: true },
)

postSchema.index({ createdAt: -1 })

export type PostDocument = InferSchemaType<typeof postSchema>

export const PostModel = model('Post', postSchema)
