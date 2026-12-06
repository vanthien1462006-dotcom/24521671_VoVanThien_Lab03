/** @typedef {import('./agentTools.contract.js').ApprovalGate} ApprovalGate */
/** @typedef {import('./agentTools.contract.js').ApprovalDetails} ApprovalDetails */
/** @typedef {import('./agentTools.contract.js').ToolClient} ToolClient */

/**
 * The single place that asks a human to approve a tool action. WebMCP runtimes are still changing, so the
 * call to `client.requestUserInteraction` lives only here. Without it, the same page dialog is used through
 * the gate. The answer is true only when the page's own approval gate said true; whatever the runtime
 * returns is ignored, and any failure, cancel, malformed answer or missing gate returns false.
 * @param {ToolClient | undefined | null} client
 * @param {ApprovalDetails} details
 * @param {ApprovalGate | undefined} gate
 * @returns {Promise<boolean>}
 */
export async function requestApproval(client, details, gate) {
  try {
    if (!details || typeof details.title !== 'string' || typeof details.payload !== 'string') return false
    if (typeof gate?.request !== 'function') return false

    let decision
    // Asked at most once, even if a runtime invokes the callback again.
    const askHuman = () => {
      decision ??= Promise.resolve(gate.request(details)).then((answer) => answer === true)
      return decision
    }

    if (typeof client?.requestUserInteraction === 'function') {
      await client.requestUserInteraction(askHuman)
      return decision === undefined ? false : await decision
    }
    return await askHuman()
  } catch {
    return false
  }
}
