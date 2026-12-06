import { useEffect } from 'react'
import { createAgentTools } from './agentTools.js'
import { registerToolWithLifecycle, resolveModelContext } from './modelContextTools.js'

/**
 * Registers the Homework 2 tools with the browser's WebMCP model context and returns one cleanup that
 * aborts every registration. Without a model context it does nothing, so unsupported browsers are fine.
 * @param {{
 *   reels: ReadonlyArray<import('../components/recoilTelemetry.contract.js').TelemetryReel>,
 *   dispatch: (action: import('../context/appReducer.contract.js').AppAction) => void,
 *   gate: import('./agentTools.contract.js').ApprovalGate,
 *   modelContext?: ReturnType<typeof resolveModelContext>,
 *   onError?: (error: unknown) => void,
 * }} options
 * @returns {() => void}
 */
export function registerAgentTools({ reels, dispatch, gate, modelContext = resolveModelContext(), onError }) {
  if (!modelContext) return () => {}
  const cleanups = createAgentTools({ reels, dispatch, gate }).map((tool) =>
    registerToolWithLifecycle(modelContext, tool, { onError }),
  )
  return () => {
    for (const cleanup of cleanups) cleanup()
  }
}

/**
 * Keeps the agent tools registered while the dashboard is mounted. The tools are registered again when the
 * reels change, so they always read current data, and removed when the component unmounts.
 * @param {{ reels: ReadonlyArray<import('../components/recoilTelemetry.contract.js').TelemetryReel>, dispatch: (action: import('../context/appReducer.contract.js').AppAction) => void, gate: import('./agentTools.contract.js').ApprovalGate }} options
 */
export function useAgentTools({ reels, dispatch, gate }) {
  useEffect(() => registerAgentTools({ reels, dispatch, gate }), [reels, dispatch, gate])
}
