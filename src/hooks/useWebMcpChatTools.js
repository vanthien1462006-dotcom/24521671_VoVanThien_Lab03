import { useEffect } from 'react'
import { sendChatMessage } from '../api/chat.js'
import { resolveModelContext, registerToolWithLifecycle } from './modelContextTools.js'

const ROOM_IDS = Object.freeze(['telemetry', 'appeals', 'general'])

export function validateSupportMessageInput(value) {
  if (!value || !ROOM_IDS.includes(value.roomId) || typeof value.message !== 'string') return null
  const message = value.message.trim()
  if (!message || message.length > 2000) return null
  return { roomId: value.roomId, message }
}

export function createSupportMessageTool({ user, confirmAction = globalThis.confirm, sendMessage = sendChatMessage }) {
  return {
    name: 'sendSupportMessage',
    description: 'Post a message to a Lab 5 support room after the signed-in user approves the exact message.',
    inputSchema: {
      type: 'object',
      properties: {
        roomId: { type: 'string', enum: ROOM_IDS },
        message: { type: 'string', minLength: 1, maxLength: 2000 },
      },
      required: ['roomId', 'message'],
    },
    annotations: { readOnlyHint: false, consequentialHint: true, untrustedContentHint: true },
    execute: async (input, { signal } = {}) => {
      const payload = validateSupportMessageInput(input)
      if (!payload) throw new TypeError('A valid room and message are required')
      if (!user) throw new Error('Sign in is required before sending a support message')
      if (signal?.aborted) throw new DOMException('Tool execution canceled', 'AbortError')
      const approved = confirmAction?.(
        `Approve posting this message to ${payload.roomId}?\n\n${payload.message}`,
      )
      if (!approved) return 'Canceled. No message was sent.'
      const idToken = await user.getIdToken()
      const result = await sendMessage({ roomId: payload.roomId, text: payload.message, idToken, signal })
      return { status: 'sent', messageId: String(result._id), roomId: payload.roomId }
    },
  }
}

export function useWebMcpChatTools({ user, activeRoom }) {
  useEffect(() => {
    const modelContext = resolveModelContext()
    if (!modelContext || !user) return undefined

    return registerToolWithLifecycle(modelContext, createSupportMessageTool({ user }))
  }, [user, activeRoom])
}
