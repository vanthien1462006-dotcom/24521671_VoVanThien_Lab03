import * as z from 'zod/v4'

/** A post as the API and the realtime channel send it. `updatedAt` is accepted and dropped. */
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
})

export type Post = z.infer<typeof PostSchema>

export const PostListSchema = z.array(PostSchema)
