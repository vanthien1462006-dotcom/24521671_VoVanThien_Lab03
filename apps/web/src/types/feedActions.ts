import type { Post } from './post.ts'

/**
 * Confirmed posts only. Posts the server has not confirmed yet live in the
 * `useOptimisticFeed` layer, never here (Bonus 1, D24).
 */
export interface FeedState {
  posts: readonly Post[]
}

/** The first load. Posts already in the state that it lacks (realtime or just created) stay in front (D36). */
export interface LoadedAction {
  type: 'LOADED'
  posts: readonly Post[]
}

/** A realtime insert. Prepended unless its `_id` is already in the list. */
export interface DeltaAction {
  type: 'DELTA'
  post: Post
}

/** The HTTP answer to the user's own submit. Prepended unless its `_id` or `clientRequestId` is already in the list. */
export interface ConfirmedAction {
  type: 'CONFIRMED'
  post: Post
}

/** A realtime update (for example a moderator verification). Replaces the post with the same `_id`. */
export interface UpdatedAction {
  type: 'UPDATED'
  post: Post
}

export type FeedAction = LoadedAction | DeltaAction | ConfirmedAction | UpdatedAction
