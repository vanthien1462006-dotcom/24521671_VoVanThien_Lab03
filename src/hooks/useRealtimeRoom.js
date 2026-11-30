import { useEffect } from 'react'
import Pusher from 'pusher-js'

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
    key: import.meta.env.VITE_PUSHER_KEY,
    cluster: import.meta.env.VITE_PUSHER_CLUSTER,
  }), [roomId, dispatch])
}
