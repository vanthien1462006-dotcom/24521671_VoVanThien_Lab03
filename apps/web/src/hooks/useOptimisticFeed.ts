import { startTransition, useCallback, useEffect, useMemo, useOptimistic, useRef, useState } from 'react'
import type { ClientRequestId, PendingEntry, SubmitStep } from '../types/offlineQueue.ts'
import type { Post } from '../types/post.ts'

/** What a pending entry is before it has a status. */
export type PendingDraft = Pick<PendingEntry, 'clientRequestId' | 'caption' | 'previewUrl'>

/** How one submit attempt ended. */
export type PendingOutcome =
  | { kind: 'confirmed' }
  | { kind: 'queued' }
  | { kind: 'failed'; step?: SubmitStep }
  /** Aborted (the page was left): the entry just goes. */
  | { kind: 'discarded' }

export interface UseOptimisticFeedOptions {
  /** Frees a preview URL once nothing shows it. Defaults to `URL.revokeObjectURL`. */
  revoke?: (url: string) => void
}

export interface OptimisticFeed {
  /** Entries to show above the confirmed posts, newest first. Never one whose post is confirmed. */
  pending: readonly PendingEntry[]
  /**
   * Shows the entry as `sending` inside a transition until `work` settles, then keeps it as
   * `failed` or `queued`, or lets it go. A rejected `work` counts as failed.
   */
  run: (draft: PendingDraft, work: () => Promise<PendingOutcome>) => Promise<void>
  /** Drops a failed or queued entry. */
  discard: (clientRequestId: ClientRequestId) => void
  /** Shows entries without a transition, for example queued items found after a reload. */
  restore: (entries: readonly PendingEntry[]) => void
}

const STEPS: ReadonlySet<string> = new Set<SubmitStep>(['sign', 'upload', 'create'])

function stepOf(error: unknown): SubmitStep | undefined {
  const step: unknown = typeof error === 'object' && error !== null ? Reflect.get(error, 'step') : undefined
  return typeof step === 'string' && STEPS.has(step) ? (step as SubmitStep) : undefined
}

/** Replaces the entry with the same id in place, or puts it first. */
function upsert(entries: readonly PendingEntry[], entry: PendingEntry): readonly PendingEntry[] {
  const index = entries.findIndex((item) => item.clientRequestId === entry.clientRequestId)
  if (index === -1) {
    return [entry, ...entries]
  }
  return entries.map((item, position) => (position === index ? entry : item))
}

function settle(draft: PendingDraft, outcome: PendingOutcome): PendingEntry | undefined {
  switch (outcome.kind) {
    case 'failed':
      return { ...draft, status: 'failed', ...(outcome.step === undefined ? {} : { failedStep: outcome.step }) }
    case 'queued':
      return { ...draft, status: 'queued' }
    case 'confirmed':
    case 'discarded':
      return undefined
    default: {
      const unknownOutcome: never = outcome
      return unknownOutcome
    }
  }
}

/**
 * The pending-post layer of the feed (Bonus 1, D24). `sending` lives in React 19
 * `useOptimistic`, so it ends with its transition; `failed` and `queued` entries are kept
 * in state so they survive the transition. An entry is hidden as soon as `confirmed`
 * holds a post with the same `clientRequestId`, whether that post came from the HTTP
 * answer or from realtime first.
 */
export function useOptimisticFeed(confirmed: readonly Post[], options: UseOptimisticFeedOptions = {}): OptimisticFeed {
  const revokeRef = useRef(options.revoke ?? ((url: string) => URL.revokeObjectURL(url)))
  useEffect(() => {
    revokeRef.current = options.revoke ?? ((url: string) => URL.revokeObjectURL(url))
  })
  const [settled, setSettled] = useState<readonly PendingEntry[]>([])
  const [optimistic, showSending] = useOptimistic(settled, upsert)

  const confirmedIds = useMemo(() => {
    const ids = new Set<string>()
    for (const post of confirmed) {
      if (post.clientRequestId !== undefined) {
        ids.add(post.clientRequestId)
      }
    }
    return ids
  }, [confirmed])

  const pending = useMemo(
    () => optimistic.filter((entry) => !confirmedIds.has(entry.clientRequestId)),
    [optimistic, confirmedIds],
  )

  const run = useCallback(
    (draft: PendingDraft, work: () => Promise<PendingOutcome>) =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          showSending({ ...draft, status: 'sending' })
          let outcome: PendingOutcome
          try {
            outcome = await work()
          } catch (error) {
            const step = stepOf(error)
            outcome = { kind: 'failed', ...(step === undefined ? {} : { step }) }
          }
          const next = settle(draft, outcome)
          if (next === undefined) {
            revokeRef.current(draft.previewUrl)
          }
          // Updates after an await need their own transition to land with the optimistic reset.
          startTransition(() => {
            setSettled((current) =>
              next === undefined
                ? current.filter((item) => item.clientRequestId !== draft.clientRequestId)
                : upsert(current, next),
            )
          })
          resolve()
        })
      }),
    [showSending],
  )

  const discard = useCallback(
    (clientRequestId: ClientRequestId) => {
      const gone = settled.find((item) => item.clientRequestId === clientRequestId)
      if (gone) {
        revokeRef.current(gone.previewUrl)
      }
      setSettled((current) => current.filter((item) => item.clientRequestId !== clientRequestId))
    },
    [settled],
  )

  const restore = useCallback((entries: readonly PendingEntry[]) => {
    setSettled((current) => entries.reduceRight((list, entry) => upsert(list, entry), current))
  }, [])

  return { pending, run, discard, restore }
}
