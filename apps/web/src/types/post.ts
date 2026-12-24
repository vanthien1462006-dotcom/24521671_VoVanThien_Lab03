import * as z from 'zod/v4'

/** A post as the API and the realtime channel send it. `updatedAt` is accepted and dropped. */
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
  /** The submit intent that created the post (Bonus 1); absent on older posts. */
  clientRequestId: z.uuid().optional(),
  /** Set by a moderator through the audited API route (Bonus 2); absent on older posts. */
  moderatorVerified: z.boolean().optional(),
})

export type Post = z.infer<typeof PostSchema>

export const PostListSchema = z.array(PostSchema)
