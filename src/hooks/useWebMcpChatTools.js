import { useEffect } from 'react'
import { sendChatMessage } from '../api/chat.js'
import { resolveModelContext, registerToolWithLifecycle } from './modelContextTools.js'
import { requestApproval } from './requestApproval.js'
import { sanitizeToolText } from './validateToolInput.js'
import { CHAT_ROOM_IDS } from '../data/chatRooms.js'

const ROOM_IDS = CHAT_ROOM_IDS
const MAX_MESSAGE_LENGTH = 2000

export function validateSupportMessageInput(value) {
  if (!value || !ROOM_IDS.includes(value.roomId) || typeof value.message !== 'string') return null
  let message
  try {
    message = sanitizeToolText(value.message, MAX_MESSAGE_LENGTH)
  } catch {
    return null
  }
  if (!message) return null
  return { roomId: value.roomId, message }
}

function abortError() {
  return new DOMException('Tool execution canceled', 'AbortError')
}

/**
 * Tool that posts a message to a support room after a person approves the exact room and text in the page
 * dialog. Validation comes first; cancel, an approval error or an abort means no token lookup and no request.
 * @param {{
 *   user: { getIdToken: () => Promise<string> } | null | undefined,
 *   gate: import('./agentTools.contract.js').ApprovalGate,
 *   sendMessage?: typeof sendChatMessage,
 * }} options
 */
export function createSupportMessageTool({ user, gate, sendMessage = sendChatMessage }) {
  return {
    name: 'sendSupportMessage',
    description: 'Post a message to a Lab 5 support room after the signed-in user approves the exact message.',
    inputSchema: {
      type: 'object',
      properties: {
        roomId: { type: 'string', enum: ROOM_IDS },
        message: { type: 'string', minLength: 1, maxLength: MAX_MESSAGE_LENGTH },
      },
      required: ['roomId', 'message'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, consequentialHint: true, untrustedContentHint: true },
    execute: async (input, client = {}) => {
      const payload = validateSupportMessageInput(input)
      if (!payload) throw new TypeError('A valid room and message are required')
      if (!user) throw new Error('Sign in is required before sending a support message')
      if (client?.signal?.aborted) throw abortError()

      const approved = await requestApproval(
        client,
        { title: `Post this message to the "${payload.roomId}" room?`, payload: payload.message },
        gate,
      )
      if (!approved) return 'Canceled. No message was sent.'
      // The person may have taken a while; a call cancelled in the meantime must not send.
      if (client?.signal?.aborted) throw abortError()

      const idToken = await user.getIdToken()
      const result = await sendMessage({ roomId: payload.roomId, text: payload.message, idToken, signal: client?.signal })
      return { status: 'sent', messageId: String(result._id), roomId: payload.roomId }
    },
  }
}

export function useWebMcpChatTools({ user, activeRoom, gate }) {
  useEffect(() => {
    const modelContext = resolveModelContext()
    if (!modelContext || !user) return undefined

    return registerToolWithLifecycle(modelContext, createSupportMessageTool({ user, gate }))
  }, [user, activeRoom, gate])
}
