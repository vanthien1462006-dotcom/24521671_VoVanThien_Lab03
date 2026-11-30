import { useEffect } from 'react'
import Pusher from 'pusher-js'

const VITE_ENV = import.meta.env || {}
const PUSHER_KEY = VITE_ENV.VITE_PUSHER_KEY
const PUSHER_CLUSTER = VITE_ENV.VITE_PUSHER_CLUSTER

export function connectRealtimeRoom({ roomId, dispatch, key, cluster, createClient = (appKey, options) => new Pusher(appKey, options) }) {
  if (!key || !cluster || !roomId) return () => {}

  const client = createClient(key, { cluster, forceTLS: true })
  const channelName = `room-${roomId}`
  const channel = client.subscribe(channelName)
  const handleMessage = (message) => dispatch({ type: 'APPEND_MESSAGE', message })
  channel.bind('chat-message', handleMessage)

  return () => {
    channel.unbind('chat-message', handleMessage)
    client.unsubscribe(channelName)
    client.disconnect()
  }
}

export function useRealtimeRoom(roomId, dispatch) {
  useEffect(() => connectRealtimeRoom({
    roomId,
    dispatch,
    key: PUSHER_KEY,
    cluster: PUSHER_CLUSTER,
  }), [roomId, dispatch])
}
