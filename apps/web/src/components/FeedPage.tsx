import { useEffect, useRef, useState } from 'react'
import Pusher from 'pusher-js'
import { SAMPLE_DATA_LABEL, SAMPLE_POSTS, SAMPLE_STORIES, SAMPLE_VERIFIED_POST_IDS } from '../data/sampleFeed.ts'
import { useOfflineQueue } from '../hooks/useOfflineQueue.ts'
import { useOptimisticFeed } from '../hooks/useOptimisticFeed.ts'
import type { PendingOutcome } from '../hooks/useOptimisticFeed.ts'
import type { ClientRequestId, PendingEntry, QueueRecord, QueueStore } from '../types/offlineQueue.ts'
import { useSocialFeed } from '../hooks/useSocialFeed.ts'
import type { PusherConfig, PusherFactory } from '../hooks/usePusherDelta.ts'
import { fetchPosts } from '../lib/api.ts'
import { uploadToCloudinary } from '../lib/cloudinaryUpload.ts'
import { getFirebaseAuth, getIdToken } from '../lib/firebase.ts'
import { createPost, fetchMyRoles, requestSignature, setPostVerified } from '../lib/mediaApi.ts'
import type { ImageMimeType } from '../lib/mediaApi.ts'
import { idbQueueStore } from '../lib/idbQueueStore.ts'
import { classifyFlushError, memoryQueueStore } from '../lib/offlineQueue.ts'
import type { FlushReport } from '../lib/offlineQueue.ts'
import { createSubmitGuard } from '../lib/submitGuard.ts'
import { SubmitStepError, submitEvidencePost } from '../lib/submitEvidencePost.ts'
import type { SubmitDeps } from '../lib/submitEvidencePost.ts'
import { EvidenceUploadForm } from './EvidenceUploadForm.tsx'
import type { EvidenceDraft, SubmitAnswer } from './EvidenceUploadForm.tsx'
import { PostStream } from './PostStream.tsx'
import type { PendingCardView } from './PostStream.tsx'
import { StoriesCarousel } from './StoriesCarousel.tsx'
import { AiSummaryPanel } from './AiSummaryPanel.tsx'
import styles from './FeedPage.module.css'

export interface FeedPageProps {
  signedIn: boolean
  /** API origin without a trailing slash; empty means same origin. */
  apiBaseUrl: string
  /** Undefined turns realtime off. */
  pusherConfig: PusherConfig | undefined
}

const createPusher: PusherFactory = (key, options) => new Pusher(key, options)

function toImageMimeType(type: string): ImageMimeType | undefined {
  return type === 'image/jpeg' || type === 'image/png' || type === 'image/webp' ? type : undefined
}

async function requireToken(): Promise<string> {
  const token = await getIdToken()
  if (token === undefined) {
    throw new Error('Not signed in')
  }
  return token
}

/** What a pending card needs to be shown again and retried. */
interface PendingRecord {
  caption: string
  file: File
  previewUrl: string
  username: string
  createdAt: string
}

function createQueueStore(): QueueStore {
  // Some private windows have no IndexedDB; the queue then lasts only as long as the page.
  return typeof indexedDB === 'undefined' ? memoryQueueStore() : idbQueueStore()
}

function asFile(blob: Blob): File {
  return blob instanceof File ? blob : new File([blob], 'queued-image', { type: blob.type })
}

/** A network failure (not a timeout, not an HTTP answer): the intent is queued instead of failed. */
function isOfflineFailure(error: unknown): boolean {
  return error instanceof SubmitStepError && error.reason === 'failed' && classifyFlushError(error) === 'network'
}

function createSubmitDeps(apiBaseUrl: string): SubmitDeps {
  return {
    /** Step 1: ask the API for a short-lived signature. */
    requestSignature: ({ file, token, signal }) => {
      const mimeType = toImageMimeType(file.type)
      if (mimeType === undefined) {
        return Promise.reject(new Error('Unsupported image type'))
      }
      return requestSignature({ mimeType, size: file.size, token, signal, baseUrl: apiBaseUrl })
    },
    /** Step 2: send the file straight to Cloudinary, with real upload progress. */
    upload: ({ file, signed, signal, onProgress }) => uploadToCloudinary({ file, signed, signal, onProgress }),
    /** Step 3: store the CDN URL with the caption. */
    createPost: ({ caption, mediaUrl, token, clientRequestId, signal }) =>
      createPost({ caption, mediaUrl, token, clientRequestId, signal, baseUrl: apiBaseUrl }),
  }
}

export function FeedPage({ signedIn, apiBaseUrl, pusherConfig }: FeedPageProps) {
  const { posts, status, dispatch } = useSocialFeed({
    load: (signal) => fetchPosts({ signal, baseUrl: apiBaseUrl }),
    pusherConfig,
    createPusher,
  })
  const optimistic = useOptimisticFeed(posts)
  const [records, setRecords] = useState<ReadonlyMap<ClientRequestId, PendingRecord>>(new Map())
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const controllersRef = useRef(new Set<AbortController>())
  const guardRef = useRef(createSubmitGuard())
  const [isModerator, setIsModerator] = useState(false)
  const [moderationError, setModerationError] = useState(false)

  useEffect(() => {
    if (!signedIn) {
      return undefined
    }
    let active = true
    // Roles come from PostgreSQL through the API; any failure means no moderator controls.
    requireToken()
      .then((token) => fetchMyRoles({ token, baseUrl: apiBaseUrl }))
      .then((roles) => {
        if (active) setIsModerator(roles.includes('moderator'))
      })
      .catch(() => {
        if (active) setIsModerator(false)
      })
    return () => {
      active = false
    }
  }, [signedIn, apiBaseUrl])

  async function moderate(postId: string, verified: boolean): Promise<void> {
    setModerationError(false)
    try {
      const token = await requireToken()
      const now = await setPostVerified({ postId, verified, token, baseUrl: apiBaseUrl })
      const post = posts.find((item) => item._id === postId)
      if (post) {
        // Realtime sends the same change; UPDATED replaces by _id, so applying both is safe.
        dispatch({ type: 'UPDATED', post: { ...post, moderatorVerified: now } })
      }
    } catch {
      setModerationError(true)
    }
  }
  const [queueStore] = useState(createQueueStore)

  const queue = useOfflineQueue({
    store: queueStore,
    // After a reload Firebase restores the user a moment later; sending waits for it.
    canFlush: signedIn,
    getToken: requireToken,
    send: async (item, token) => {
      const result = await submitEvidencePost({
        file: asFile(item.file),
        caption: item.caption,
        token,
        clientRequestId: item.clientRequestId,
        dispatch,
        deps: createSubmitDeps(apiBaseUrl),
      })
      if (result.status !== 'created') {
        throw new Error('The queued post was not sent')
      }
    },
    onRestore: (items) => restoreQueued(items),
    onFlushed: (report) => applyFlush(report),
  })

  function restoreQueued(items: readonly QueueRecord[]) {
    const restored = items.map((item) => {
      const file = asFile(item.file)
      const record: PendingRecord = {
        caption: item.caption,
        file,
        previewUrl: URL.createObjectURL(file),
        username: getFirebaseAuth().currentUser?.displayName ?? 'You',
        createdAt: new Date(item.createdAt).toISOString(),
      }
      return [item.clientRequestId, record, item.failed === true] as const
    })
    setRecords((current) => {
      const next = new Map(current)
      for (const [id, record] of restored) {
        if (!next.has(id)) next.set(id, record)
      }
      return next
    })
    optimistic.restore(
      restored.map(([clientRequestId, record, failed]): PendingEntry => ({
        clientRequestId,
        caption: record.caption,
        previewUrl: record.previewUrl,
        status: failed ? 'failed' : 'queued',
      })),
    )
  }

  function applyFlush(report: FlushReport) {
    for (const id of report.sent) {
      optimistic.discard(id)
      forget(id)
    }
    const rejected: PendingEntry[] = []
    for (const id of report.rejected) {
      const record = records.get(id)
      if (record !== undefined) {
        rejected.push({ clientRequestId: id, caption: record.caption, previewUrl: record.previewUrl, status: 'failed' })
      }
    }
    if (rejected.length > 0) {
      optimistic.restore(rejected)
    }
  }

  function queueEntry(clientRequestId: ClientRequestId, record: PendingRecord): Promise<void> {
    return queue.enqueue({
      clientRequestId,
      caption: record.caption,
      file: record.file,
      createdAt: Date.parse(record.createdAt),
      attempts: 0,
    })
  }

  useEffect(() => {
    const controllers = controllersRef.current
    return () => {
      // Leaving the page cancels running uploads; their pending cards go with them.
      for (const controller of controllers) {
        controller.abort()
      }
    }
  }, [])

  function forget(clientRequestId: ClientRequestId) {
    setRecords((current) => {
      const next = new Map(current)
      next.delete(clientRequestId)
      return next
    })
  }

  /** One attempt for one intent. A second attempt with the same id while one runs joins it. */
  function attempt(clientRequestId: ClientRequestId, record: PendingRecord): Promise<PendingOutcome['kind']> {
    return guardRef.current.run(clientRequestId, async () => {
      const controller = new AbortController()
      controllersRef.current.add(controller)
      setProgress(undefined)
      // Written inside the transition's work, read after it.
      const last: { kind: PendingOutcome['kind'] } = { kind: 'failed' }
      try {
        await optimistic.run({ clientRequestId, caption: record.caption, previewUrl: record.previewUrl }, async () => {
          let outcome: PendingOutcome
          try {
            if (!queue.isOnline()) {
              // Offline: no request is tried; the queue sends it on the next `online` event.
              await queueEntry(clientRequestId, record)
              last.kind = 'queued'
              return { kind: 'queued' } satisfies PendingOutcome
            }
            const token = await requireToken()
            const result = await submitEvidencePost({
              file: record.file,
              caption: record.caption,
              token,
              clientRequestId,
              dispatch,
              deps: createSubmitDeps(apiBaseUrl),
              signal: controller.signal,
              onProgress: setProgress,
            })
            outcome = { kind: result.status === 'created' ? 'confirmed' : 'discarded' }
          } catch (error) {
            if (isOfflineFailure(error)) {
              // The connection dropped mid-way: keep the intent and send it when back online.
              await queueEntry(clientRequestId, record)
              outcome = { kind: 'queued' }
            } else {
              // D39: the card stays as failed and names the step; Retry reuses the id.
              outcome = error instanceof SubmitStepError ? { kind: 'failed', step: error.step } : { kind: 'failed' }
            }
          }
          last.kind = outcome.kind
          return outcome
        })
      } finally {
        setProgress(undefined)
        controllersRef.current.delete(controller)
      }
      if (last.kind === 'confirmed' || last.kind === 'discarded') {
        forget(clientRequestId)
      }
      return last.kind
    })
  }

  async function submitPost({ caption, file, clientRequestId }: EvidenceDraft): Promise<SubmitAnswer> {
    const user = getFirebaseAuth().currentUser
    const existing = records.get(clientRequestId)
    const record: PendingRecord = existing ?? {
      caption,
      file,
      previewUrl: URL.createObjectURL(file),
      username: user?.displayName ?? 'You',
      createdAt: new Date().toISOString(),
    }
    if (existing === undefined) {
      setRecords((current) => new Map(current).set(clientRequestId, record))
    }
    const kind = await attempt(clientRequestId, record)
    return kind === 'confirmed' ? 'created' : 'kept'
  }

  function retry(clientRequestId: ClientRequestId) {
    const record = records.get(clientRequestId)
    if (record !== undefined) {
      // A refused queued item leaves the queue; this attempt queues it again if it must.
      void queue.remove(clientRequestId).finally(() => attempt(clientRequestId, record))
    }
  }

  function discard(clientRequestId: ClientRequestId) {
    optimistic.discard(clientRequestId)
    forget(clientRequestId)
    void queue.remove(clientRequestId)
  }

  const pendingViews: PendingCardView[] = optimistic.pending.map((entry) => {
    const record = records.get(entry.clientRequestId)
    return {
      entry,
      username: record?.username ?? 'You',
      createdAt: record?.createdAt ?? new Date(0).toISOString(),
    }
  })

  const usingSamples = status === 'error'
  // Pending posts stay visible on top of the sample posts until their submission settles.
  const visiblePosts = usingSamples ? SAMPLE_POSTS : posts

  return (
    <section className={styles.page} aria-label="Evidence feed">
      <p className={styles.label}>{SAMPLE_DATA_LABEL} Stories are always sample data.</p>
      <StoriesCarousel stories={SAMPLE_STORIES} />
      <EvidenceUploadForm signedIn={signedIn} onSubmit={submitPost} />
      <AiSummaryPanel />
      {status === 'loading' ? <output className={styles.notice}>Loading posts…</output> : null}
      {usingSamples ? (
        <output className={styles.notice}>
          The API could not be reached, so these posts are sample data. {SAMPLE_DATA_LABEL}
        </output>
      ) : null}
      {moderationError ? (
        <p className={styles.notice} role="alert">
          The verification could not be changed. Try again.
        </p>
      ) : null}
      {status === 'loading' ? null : (
        <PostStream
          posts={visiblePosts}
          pending={pendingViews}
          canModerate={signedIn && isModerator && !usingSamples}
          onModerate={(postId, verified) => void moderate(postId, verified)}
          onRetry={retry}
          onDiscard={discard}
          verifiedIds={usingSamples ? SAMPLE_VERIFIED_POST_IDS : undefined}
          {...(progress === undefined ? {} : { pendingProgress: progress })}
        />
      )}
    </section>
  )
}
