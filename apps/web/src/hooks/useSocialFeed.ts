import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { Dispatch } from 'react'
import { feedReducer, INITIAL_FEED_STATE } from '../lib/feedReducer.ts'
import type { FeedAction } from '../types/feedActions.ts'
import { PostSchema } from '../types/post.ts'
import type { Post } from '../types/post.ts'
import { INSERTED_EVENT, POSTS_CHANNEL, UPDATED_EVENT, usePusherDelta } from './usePusherDelta.ts'
import type { PusherConfig, PusherFactory } from './usePusherDelta.ts'

export type FeedStatus = 'loading' | 'ready' | 'error'

export interface UseSocialFeedOptions {
  load: (signal: AbortSignal) => Promise<readonly Post[]>
  pusherConfig: PusherConfig | undefined
  createPusher: PusherFactory
}

export interface SocialFeed {
  posts: readonly Post[]
  status: FeedStatus
  /** Sends one action to `feedReducer` (for example `CONFIRMED` after the user's own submit). */
  dispatch: Dispatch<FeedAction>
  /** Adds a post the user just created. A post that is already present (by `_id`) is not added twice. */
  addPost: (post: Post) => void
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/**
 * Loads the feed once, then applies realtime inserts. All changes go through
 * `feedReducer`, so a post that arrives while the first load is still running
 * (realtime or just created) is kept in front of the loaded list. Pending posts are
 * not here; see `useOptimisticFeed`.
 */
export function useSocialFeed({ load, pusherConfig, createPusher }: UseSocialFeedOptions): SocialFeed {
  const [state, dispatch] = useReducer(feedReducer, INITIAL_FEED_STATE)
  const [status, setStatus] = useState<FeedStatus>('loading')
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    const controller = new AbortController()
    loadRef
      .current(controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) {
          return
        }
        dispatch({ type: 'LOADED', posts: loaded })
        setStatus('ready')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return
        }
        setStatus('error')
      })
    return () => {
      controller.abort()
    }
  }, [])

  const handlePost = useCallback((post: Post) => {
    dispatch({ type: 'DELTA', post })
  }, [])

  const handleUpdate = useCallback((post: Post) => {
    dispatch({ type: 'UPDATED', post })
  }, [])

  usePusherDelta({
    config: pusherConfig,
    createPusher,
    channel: POSTS_CHANNEL,
    event: INSERTED_EVENT,
    schema: PostSchema,
    onInsert: handlePost,
    updateEvent: UPDATED_EVENT,
    onUpdate: handleUpdate,
  })

  return { posts: state.posts, status, dispatch, addPost: handlePost }
}
