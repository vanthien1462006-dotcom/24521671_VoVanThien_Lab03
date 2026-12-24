import type { FeedAction, FeedState } from '../types/feedActions.ts'
import type { Post } from '../types/post.ts'

export const INITIAL_FEED_STATE: FeedState = { posts: [] }

function hasId(posts: readonly Post[], id: string): boolean {
  return posts.some((item) => item._id === id)
}

function hasClientRequestId(posts: readonly Post[], clientRequestId: string | undefined): boolean {
  return clientRequestId !== undefined && posts.some((item) => item.clientRequestId === clientRequestId)
}

function loaded(state: FeedState, posts: readonly Post[]): FeedState {
  const loadedIds = new Set(posts.map((item) => item._id))
  // Posts that reached the state before the load finished (realtime or just created) stay in front (D36).
  const kept = state.posts.filter((item) => !loadedIds.has(item._id))
  return { posts: [...kept, ...posts] }
}

/**
 * The single source of confirmed-feed changes. Pure: it never mutates `state` and returns
 * the same object when an action changes nothing, so React can skip the render.
 */
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'LOADED':
      return loaded(state, action.posts)
    case 'DELTA':
      return hasId(state.posts, action.post._id) ? state : { posts: [action.post, ...state.posts] }
    case 'CONFIRMED':
      // Realtime may have delivered the same post first; then nothing changes.
      return hasId(state.posts, action.post._id) || hasClientRequestId(state.posts, action.post.clientRequestId)
        ? state
        : { posts: [action.post, ...state.posts] }
    case 'UPDATED': {
      const index = state.posts.findIndex((item) => item._id === action.post._id)
      return index === -1
        ? state
        : { posts: state.posts.map((item, position) => (position === index ? action.post : item)) }
    }
    default: {
      const unknownAction: never = action
      return unknownAction
    }
  }
}
