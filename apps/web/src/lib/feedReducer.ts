import type { FeedAction, FeedPost, FeedState } from '../types/feedActions.ts'
import type { Post } from '../types/post.ts'

export const INITIAL_FEED_STATE: FeedState = { posts: [] }

function isPending(item: FeedPost): boolean {
  return 'pending' in item && item.pending
}

function hasId(posts: ReadonlyArray<FeedPost>, id: string): boolean {
  return posts.some((item) => item._id === id)
}

function indexOfPending(posts: ReadonlyArray<FeedPost>, pendingId: string): number {
  return posts.findIndex((item) => item._id === pendingId && isPending(item))
}

function loaded(state: FeedState, posts: readonly Post[]): FeedState {
  const loadedIds = new Set(posts.map((item) => item._id))
  // Posts that reached the state before the load finished (realtime or pending) stay in front (D36).
  const kept = state.posts.filter((item) => !loadedIds.has(item._id))
  return { posts: [...kept, ...posts] }
}

function confirm(state: FeedState, pendingId: string, post: Post): FeedState {
  const index = indexOfPending(state.posts, pendingId)
  const alreadyShown = hasId(state.posts, post._id)
  if (index === -1) {
    return alreadyShown ? state : { posts: [post, ...state.posts] }
  }
  if (alreadyShown) {
    // Realtime delivered the post first: only the pending copy goes.
    return { posts: state.posts.filter((_, position) => position !== index) }
  }
  return { posts: state.posts.map((item, position) => (position === index ? post : item)) }
}

/**
 * The single source of feed changes. Pure: it never mutates `state` and returns
 * the same object when an action changes nothing, so React can skip the render.
 */
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'LOADED':
      return loaded(state, action.posts)
    case 'DELTA':
      return hasId(state.posts, action.post._id) ? state : { posts: [action.post, ...state.posts] }
    case 'OPTIMISTIC_ADD':
      return hasId(state.posts, action.pending._id) ? state : { posts: [action.pending, ...state.posts] }
    case 'CONFIRM':
      return confirm(state, action.pendingId, action.post)
    case 'ROLLBACK': {
      const index = indexOfPending(state.posts, action.pendingId)
      return index === -1 ? state : { posts: state.posts.filter((_, position) => position !== index) }
    }
    default: {
      const unknownAction: never = action
      return unknownAction
    }
  }
}
