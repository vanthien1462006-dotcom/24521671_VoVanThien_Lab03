import { createContext, useContext } from 'react'

/** @typedef {import('../hooks/agentTools.contract.js').ApprovalGate} ApprovalGate */

/**
 * Carries the one approval gate the dashboard owns, so tools, the chat composer and the dialog all talk
 * to the same pending request.
 * @type {import('react').Context<ApprovalGate | null>}
 */
export const ApprovalContext = createContext(null)

/** @returns {ApprovalGate} */
export function useApprovalGate() {
  const gate = useContext(ApprovalContext)
  if (gate === null) throw new Error('useApprovalGate must be used inside an ApprovalContext provider')
  return gate
}
