import { useEffect, useId, useRef, useState } from 'react'
import { useAppDispatch, useAppState } from '../context/AppContext.js'
import { useApprovalGate } from '../context/ApprovalContext.js'
import { CHAT_ROOMS } from '../data/chatRooms.js'
import { sendChatMessage } from '../api/chat.js'
import { useFirebaseUser } from '../hooks/useFirebaseUser.js'
import { useRealtimeRoom } from '../hooks/useRealtimeRoom.js'
import { useWebMcpChatTools } from '../hooks/useWebMcpChatTools.js'
import { RoomDrawer } from './RoomDrawer.jsx'
import styles from './ChatWorkspace.module.css'

/**
 * Message composer. It is keyed by the staged draft's id, so a new draft mounts a fresh composer that starts
 * from the draft text; the text is only ever initial state and is never copied from props in an effect.
 * @param {{ user: object | null, roomId: string, initialText: string, onSent: (message: object) => void, onStatus: (status: string) => void }} props
 */
function ChatComposer({ user, roomId, initialText, onSent, onStatus }) {
  const messageId = useId()
  const [text, setText] = useState(initialText)
  const [sending, setSending] = useState(false)
  const controllerRef = useRef(null)

  // Leaving the room or the page cancels a send still in flight.
  useEffect(() => () => controllerRef.current?.abort(), [])

  async function handleSubmit(event) {
    event.preventDefault()
    const messageText = text.trim()
    if (!user || !messageText || sending) return
    const controller = new AbortController()
    controllerRef.current = controller
    setSending(true)
    onStatus('')
    try {
      const idToken = await user.getIdToken()
      if (controller.signal.aborted) return
      const message = await sendChatMessage({ roomId, text: messageText, idToken, signal: controller.signal })
      setText('')
      onSent(message)
      onStatus('Message sent.')
    } catch (error) {
      // An abort is the user leaving, not a failure: say nothing and touch no state.
      if (controller.signal.aborted || error?.name === 'AbortError') return
      onStatus('Message could not be sent. Check the server connection and try again.')
    } finally {
      if (!controller.signal.aborted) setSending(false)
    }
  }

  return (
    <form className={styles.composer} onSubmit={handleSubmit}>
      <label htmlFor={messageId}>Message</label>
      <textarea id={messageId} value={text} maxLength={2000} onChange={(event) => setText(event.target.value)} disabled={!user || sending} />
      <button type="submit" disabled={!user || sending || !text.trim()}>{sending ? 'Sending…' : 'Send message'}</button>
    </form>
  )
}

export function ChatWorkspace() {
  const { activeRoom, messages, appealDraft } = useAppState()
  const dispatch = useAppDispatch()
  const gate = useApprovalGate()
  const { user, ready, error: authError, signIn, signOut, configured } = useFirebaseUser()
  const [status, setStatus] = useState('')
  const activeRoomLabel = CHAT_ROOMS.find((room) => room.id === activeRoom)?.label ?? activeRoom

  useRealtimeRoom(activeRoom, dispatch)
  useWebMcpChatTools({ user, activeRoom, gate })

  function handleSent(message) {
    dispatch({ type: 'APPEND_MESSAGE', message })
    if (appealDraft) dispatch({ type: 'CLEAR_APPEAL_DRAFT' })
  }

  return (
    <section className={styles.workspace} aria-labelledby="chat-title">
      <header className={styles.header}>
        <hgroup>
          <h2 id="chat-title">Realtime support chat</h2>
          <p>Messages are stored by the server and delivered to the selected room.</p>
        </hgroup>
        {user ? (
          <button type="button" onClick={signOut}>Sign out {user.displayName || user.email}</button>
        ) : (
          <button type="button" onClick={signIn} disabled={!configured || !ready}>
            {configured ? 'Sign in with Google' : 'Firebase setup required'}
          </button>
        )}
      </header>

      <aside className={styles.rooms}>
        <RoomDrawer
          rooms={CHAT_ROOMS}
          activeRoom={activeRoom}
          onSelect={(roomId) => dispatch({ type: 'SET_ACTIVE_ROOM', roomId })}
        />
      </aside>

      {authError && <p role="alert">{authError}</p>}
      {!user && <p className={styles.notice}>Sign in to send a message. Realtime room updates are available when Pusher is configured.</p>}

      <ol className={styles.messages} aria-label={`${activeRoomLabel} messages`} aria-live="polite" aria-relevant="additions">
        {messages.map((message) => (
          <li key={message._id}>
            <article className={user && message.senderUid === user.uid ? styles.own : styles.other}>
              <h3>{message.senderName || 'Member'}</h3>
              <p>{message.text}</p>
              {message.createdAt && <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>}
            </article>
          </li>
        ))}
      </ol>

      {appealDraft && (
        <p className={styles.notice} role="note">
          An appeal draft was staged for reel {appealDraft.reelId}. Read it, edit it if needed, and send it yourself.
        </p>
      )}
      <ChatComposer
        key={appealDraft?.id ?? 'composer'}
        user={user}
        roomId={activeRoom}
        initialText={appealDraft?.text ?? ''}
        onSent={handleSent}
        onStatus={setStatus}
      />
      {status && <p role="status" aria-live="polite">{status}</p>}
    </section>
  )
}
