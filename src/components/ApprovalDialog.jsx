import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import { useApprovalGate } from '../context/ApprovalContext.js'
import styles from './ApprovalDialog.module.css'

/**
 * Asks a person to approve an agent action. It shows the exact text as plain text (never as markup) in a
 * native modal `<dialog>`. Escape and Cancel both refuse; nothing approves unless the Approve button is used.
 * Focus starts on Cancel and returns to the element that had it before the dialog opened.
 */
export function ApprovalDialog() {
  const gate = useApprovalGate()
  const pending = useSyncExternalStore(gate.subscribe, gate.getPending, gate.getPending)
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)
  const returnFocusRef = useRef(null)
  const titleId = useId()
  const payloadId = useId()
  const pendingId = pending?.id ?? null

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (pendingId !== null && !dialog.open) {
      returnFocusRef.current = document.activeElement
      dialog.showModal()
    }
    if (pendingId !== null) cancelRef.current?.focus()
    if (pendingId === null && dialog.open) {
      dialog.close()
      const previous = returnFocusRef.current
      returnFocusRef.current = null
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [pendingId])

  // Closing the page's dialog by any other route must not leave the request unanswered.
  useEffect(() => () => {
    const current = gate.getPending()
    if (current) gate.resolve(current.id, false)
  }, [gate])

  function handleCancel(event) {
    // Escape: keep the dialog open until the gate has recorded the refusal.
    event.preventDefault()
    if (pending) gate.resolve(pending.id, false)
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={payloadId}
      onCancel={handleCancel}
    >
      {pending && (
        <form className={styles.content} method="dialog" onSubmit={(event) => event.preventDefault()}>
          <h2 id={titleId}>{pending.details.title}</h2>
          <p>This is exactly what will be used if you approve:</p>
          <pre id={payloadId} className={styles.payload}>
            {pending.details.payload}
          </pre>
          <menu className={styles.actions}>
            <li>
              <button ref={cancelRef} type="button" onClick={() => gate.resolve(pending.id, false)}>
                Cancel
              </button>
            </li>
            <li>
              <button type="button" onClick={() => gate.resolve(pending.id, true)}>
                Approve
              </button>
            </li>
          </menu>
        </form>
      )}
    </dialog>
  )
}
