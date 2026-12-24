import { useEffect, useRef } from 'react'
import { PostSchema } from '../types/post.ts'
import type { Post } from '../types/post.ts'

export const POSTS_CHANNEL = 'posts'
export const INSERTED_EVENT = 'inserted'

/** The few Pusher members this hook uses, so tests can inject a fake. */
export interface PusherChannelLike {
  bind(event: string, handler: (data: unknown) => void): unknown
  unbind_all(): unknown
}

export interface PusherLike {
  subscribe(channel: string): PusherChannelLike
  unsubscribe(channel: string): unknown
  disconnect(): unknown
}

export type PusherFactory = (key: string, options: { cluster: string }) => PusherLike

export interface PusherConfig {
  key: string
  cluster: string
}

export interface UsePusherDeltaOptions {
  /** Undefined turns realtime off. */
  config: PusherConfig | undefined
  createPusher: PusherFactory
  /** Receives each valid, not yet seen insert. The caller owns the list. */
  onInsert: (post: Post) => void
}

/**
 * Listens for new posts. One client per mount; the cleanup unbinds, unsubscribes
 * and disconnects so no WebSocket outlives the component. Invalid payloads and
 * repeated `_id` values are ignored.
 */
export function usePusherDelta({ config, createPusher, onInsert }: UsePusherDeltaOptions): void {
  const onInsertRef = useRef(onInsert)
  const createPusherRef = useRef(createPusher)
  const key = config?.key
  const cluster = config?.cluster

  useEffect(() => {
    onInsertRef.current = onInsert
    createPusherRef.current = createPusher
  })

  useEffect(() => {
    if (key === undefined || cluster === undefined) {
      return undefined
    }

    const seen = new Set<string>()
    const pusher = createPusherRef.current(key, { cluster })
    const channel = pusher.subscribe(POSTS_CHANNEL)

    channel.bind(INSERTED_EVENT, (data: unknown) => {
      const parsed = PostSchema.safeParse(data)
      if (!parsed.success || seen.has(parsed.data._id)) {
        return
      }
      seen.add(parsed.data._id)
      onInsertRef.current(parsed.data)
    })

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(POSTS_CHANNEL)
      pusher.disconnect()
    }
  }, [key, cluster])
}
