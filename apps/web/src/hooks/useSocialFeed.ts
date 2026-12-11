import { useCallback, useEffect, useRef, useState } from 'react'
import { mergePostDelta } from '../lib/mergePostDelta.ts'
import type { Post } from '../types/post.ts'
import { usePusherDelta } from './usePusherDelta.ts'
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
  /** Adds a post the user just created. A post that is already present (by `_id`) is not added twice. */
  addPost: (post: Post) => void
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/**
 * Loads the feed once, then applies realtime inserts. A post that arrives while
 * the first load is still running is kept and merged in front of the loaded list.
 */
export function useSocialFeed({ load, pusherConfig, createPusher }: UseSocialFeedOptions): SocialFeed {
  const [posts, setPosts] = useState<readonly Post[]>([])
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
        setPosts((current) => {
          const loadedIds = new Set(loaded.map((post) => post._id))
          return [...current.filter((post) => !loadedIds.has(post._id)), ...loaded]
        })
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
    setPosts((current) => mergePostDelta(current, post))
  }, [])

  usePusherDelta({ config: pusherConfig, createPusher, onPost: handlePost })

  return { posts, status, addPost: handlePost }
}
