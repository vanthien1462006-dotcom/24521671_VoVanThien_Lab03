import { useEffect, useRef } from 'react'
import type * as z from 'zod/v4'

export const POSTS_CHANNEL = 'posts'
export const INSERTED_EVENT = 'inserted'
export const UPDATED_EVENT = 'updated'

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

export interface UsePusherDeltaOptions<T extends { _id: string }> {
  /** Undefined turns realtime off. */
  config: PusherConfig | undefined
  createPusher: PusherFactory
  channel: string
  event: string
  /** Every payload is validated with this schema; anything that fails is ignored. */
  schema: z.ZodType<T>
  /** Receives each valid, not yet seen insert. The caller owns the list. */
  onInsert: (item: T) => void
  /** Optional event for updates of existing items; every valid update is passed on. */
  updateEvent?: string
  onUpdate?: (item: T) => void
}

/**
 * Listens for inserts on one channel and event. One client per mount; the cleanup unbinds,
 * unsubscribes and disconnects so no WebSocket outlives the component. Invalid payloads
 * and repeated `_id` values are ignored.
 */
export function usePusherDelta<T extends { _id: string }>({
  config,
  createPusher,
  channel: channelName,
  event,
  schema,
  onInsert,
  updateEvent,
  onUpdate,
}: UsePusherDeltaOptions<T>): void {
  const onInsertRef = useRef(onInsert)
  const onUpdateRef = useRef(onUpdate)
  const createPusherRef = useRef(createPusher)
  const schemaRef = useRef(schema)
  const key = config?.key
  const cluster = config?.cluster

  useEffect(() => {
    onInsertRef.current = onInsert
    onUpdateRef.current = onUpdate
    createPusherRef.current = createPusher
    schemaRef.current = schema
  })

  useEffect(() => {
    if (key === undefined || cluster === undefined) {
      return undefined
    }

    const seen = new Set<string>()
    const pusher = createPusherRef.current(key, { cluster })
    const channel = pusher.subscribe(channelName)

    channel.bind(event, (data: unknown) => {
      const parsed = schemaRef.current.safeParse(data)
      if (!parsed.success || seen.has(parsed.data._id)) {
        return
      }
      seen.add(parsed.data._id)
      onInsertRef.current(parsed.data)
    })

    if (updateEvent !== undefined) {
      channel.bind(updateEvent, (data: unknown) => {
        const parsed = schemaRef.current.safeParse(data)
        if (parsed.success) {
          onUpdateRef.current?.(parsed.data)
        }
      })
    }

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(channelName)
      pusher.disconnect()
    }
  }, [key, cluster, channelName, event, updateEvent])
}
