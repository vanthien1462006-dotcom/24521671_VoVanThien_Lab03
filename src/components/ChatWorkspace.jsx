import { useId, useState } from 'react'
import { useAppDispatch, useAppState } from '../context/AppContext.js'
import { sendChatMessage } from '../api/chat.js'
import { useFirebaseUser } from '../hooks/useFirebaseUser.js'
import { useRealtimeRoom } from '../hooks/useRealtimeRoom.js'
import { useWebMcpChatTools } from '../hooks/useWebMcpChatTools.js'
import styles from './ChatWorkspace.module.css'

const CHAT_ROOMS = Object.freeze(['telemetry', 'appeals', 'general'])

export function ChatWorkspace() {
  const messageId = useId()
  const { activeRoom, messages } = useAppState()
  const dispatch = useAppDispatch()
  const { user, ready, error: authError, signIn, signOut, configured } = useFirebaseUser()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [sending, setSending] = useState(false)

  useRealtimeRoom(activeRoom, dispatch)
  useWebMcpChatTools({ user, activeRoom })

  async function handleSubmit(event) {
    event.preventDefault()
    const messageText = text.trim()
    if (!user || !messageText || sending) return
    setSending(true)
    setStatus('')
    try {
      const idToken = await user.getIdToken()
      const message = await sendChatMessage({ roomId: activeRoom, text: messageText, idToken })
      dispatch({ type: 'APPEND_MESSAGE', message })
      setText('')
      setStatus('Message sent.')
    } catch {
      setStatus('Message could not be sent. Check the server connection and try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className={styles.workspace} aria-labelledby="chat-title">
      <header className={styles.header}>
        <div>
          <h2 id="chat-title">Realtime support chat</h2>
          <p>Messages are stored by the server and delivered to the selected room.</p>
        </div>
        {user ? (
          <button type="button" onClick={signOut}>Sign out {user.displayName || user.email}</button>
        ) : (
          <button type="button" onClick={signIn} disabled={!configured || !ready}>
            {configured ? 'Sign in with Google' : 'Firebase setup required'}
          </button>
        )}
      </header>

      <label className={styles.room}>
        Chat room
        <select value={activeRoom} onChange={(event) => dispatch({ type: 'SET_ACTIVE_ROOM', roomId: event.target.value })}>
          {CHAT_ROOMS.map((room) => <option key={room} value={room}>{room}</option>)}
        </select>
      </label>

      {authError && <p role="alert">{authError}</p>}
      {!user && <p className={styles.notice}>Sign in to send a message. Realtime room updates are available when Pusher is configured.</p>}

      <ol className={styles.messages} aria-label={`${activeRoom} messages`} aria-live="polite" aria-relevant="additions">
        {messages.map((message) => (
          <li key={message._id}>
            <article>
              <h3>{message.senderName || 'Member'}</h3>
              <p>{message.text}</p>
              {message.createdAt && <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>}
            </article>
          </li>
        ))}
      </ol>

      <form className={styles.composer} onSubmit={handleSubmit}>
        <label htmlFor={messageId}>Message</label>
        <textarea id={messageId} value={text} maxLength={2000} onChange={(event) => setText(event.target.value)} disabled={!user || sending} />
        <button type="submit" disabled={!user || sending || !text.trim()}>{sending ? 'Sending…' : 'Send message'}</button>
      </form>
      {status && <p role="status" aria-live="polite">{status}</p>}
    </section>
  )
}
