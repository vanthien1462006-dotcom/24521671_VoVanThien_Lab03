import { useEffect, useRef, useState } from 'react'
import Pusher from 'pusher-js'
import { SAMPLE_DATA_LABEL, SAMPLE_POSTS, SAMPLE_STORIES, SAMPLE_VERIFIED_POST_IDS } from '../data/sampleFeed.ts'
import { useOptimisticFeed } from '../hooks/useOptimisticFeed.ts'
import type { PendingOutcome } from '../hooks/useOptimisticFeed.ts'
import type { ClientRequestId } from '../types/offlineQueue.ts'
import { useSocialFeed } from '../hooks/useSocialFeed.ts'
import type { PusherConfig, PusherFactory } from '../hooks/usePusherDelta.ts'
import { fetchPosts } from '../lib/api.ts'
import { uploadToCloudinary } from '../lib/cloudinaryUpload.ts'
import { getFirebaseAuth, getIdToken } from '../lib/firebase.ts'
import { createPost, requestSignature } from '../lib/mediaApi.ts'
import type { ImageMimeType } from '../lib/mediaApi.ts'
import { createSubmitGuard } from '../lib/submitGuard.ts'
import { SubmitStepError, submitEvidencePost } from '../lib/submitEvidencePost.ts'
import type { SubmitDeps } from '../lib/submitEvidencePost.ts'
import { EvidenceUploadForm } from './EvidenceUploadForm.tsx'
import type { EvidenceDraft, SubmitAnswer } from './EvidenceUploadForm.tsx'
import { PostStream } from './PostStream.tsx'
import type { PendingCardView } from './PostStream.tsx'
import { StoriesCarousel } from './StoriesCarousel.tsx'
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
    createPost: ({ caption, mediaUrl, token, signal }) => createPost({ caption, mediaUrl, token, signal, baseUrl: apiBaseUrl }),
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
            // D39: the card stays as failed and names the step; Retry reuses the id.
            outcome = error instanceof SubmitStepError ? { kind: 'failed', step: error.step } : { kind: 'failed' }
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
      void attempt(clientRequestId, record)
    }
  }

  function discard(clientRequestId: ClientRequestId) {
    optimistic.discard(clientRequestId)
    forget(clientRequestId)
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
      {status === 'loading' ? <output className={styles.notice}>Loading posts…</output> : null}
      {usingSamples ? (
        <output className={styles.notice}>
          The API could not be reached, so these posts are sample data. {SAMPLE_DATA_LABEL}
        </output>
      ) : null}
      {status === 'loading' ? null : (
        <PostStream
          posts={visiblePosts}
          pending={pendingViews}
          onRetry={retry}
          onDiscard={discard}
          verifiedIds={usingSamples ? SAMPLE_VERIFIED_POST_IDS : undefined}
          {...(progress === undefined ? {} : { pendingProgress: progress })}
        />
      )}
    </section>
  )
}
