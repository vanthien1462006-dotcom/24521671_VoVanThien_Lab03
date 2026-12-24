import type { Post } from './post.ts'

/**
 * A post shown before the server has confirmed it. Its `_id` starts with
 * `pending-` followed by `crypto.randomUUID()`, and it never reaches the server.
 */
export type PendingPost = Post & { pending: true }

/** A confirmed post or a pending one. */
export type FeedPost = Post | PendingPost

export interface FeedState {
  posts: ReadonlyArray<FeedPost>
}

/** The first load. Posts already in the state that it lacks (realtime or pending) stay in front (D36). */
export interface LoadedAction {
  type: 'LOADED'
  posts: readonly Post[]
}

/** A realtime insert. Prepended unless its `_id` is already in the list. */
export interface DeltaAction {
  type: 'DELTA'
  post: Post
}

/** The user submitted a post: show it at once as pending. */
export interface OptimisticAddAction {
  type: 'OPTIMISTIC_ADD'
  pending: PendingPost
}

/** The server created the post: drop the pending copy, insert the real one unless its `_id` exists. */
export interface ConfirmAction {
  type: 'CONFIRM'
  pendingId: string
  post: Post
}

/** The submission failed or was aborted: drop the pending copy. */
export interface RollbackAction {
  type: 'ROLLBACK'
  pendingId: string
}

export type FeedAction = LoadedAction | DeltaAction | OptimisticAddAction | ConfirmAction | RollbackAction
