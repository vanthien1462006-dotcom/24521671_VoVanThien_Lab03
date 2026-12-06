/** @typedef {import('./agentTools.contract.js').ApprovalGate} ApprovalGate */
/** @typedef {import('./agentTools.contract.js').ApprovalDetails} ApprovalDetails */
/** @typedef {import('./agentTools.contract.js').PendingApproval} PendingApproval */

/**
 * Holds approval requests until a human answers them in the page dialog. One request is pending at a
 * time; later requests wait in order. Only an explicit `true` approves, so any other answer, a stale id
 * or an error leaves the guarded action blocked. Nothing here approves on its own.
 * @returns {ApprovalGate}
 */
export function createApprovalGate() {
  /** @type {Array<{ snapshot: PendingApproval, settle: (approved: boolean) => void }>} */
  const queue = []
  /** @type {Set<() => void>} */
  const listeners = new Set()
  let current = null
  let counter = 0

  function notify() {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch {
        // A faulty subscriber must not block the others or the decision.
      }
    }
  }

  function promote() {
    if (current === null && queue.length > 0) current = queue.shift()
  }

  return {
    request(details) {
      if (!details || typeof details.title !== 'string' || typeof details.payload !== 'string') {
        return Promise.reject(new TypeError('Approval details need a string title and payload'))
      }
      return new Promise((settle) => {
        counter += 1
        const snapshot = Object.freeze({
          id: `approval-${counter}`,
          details: Object.freeze({ title: details.title, payload: details.payload }),
        })
        queue.push({ snapshot, settle })
        promote()
        notify()
      })
    },
    getPending() {
      return current ? current.snapshot : null
    },
    resolve(id, approved) {
      if (current === null || current.snapshot.id !== id) return
      const { settle } = current
      current = null
      settle(approved === true)
      promote()
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
