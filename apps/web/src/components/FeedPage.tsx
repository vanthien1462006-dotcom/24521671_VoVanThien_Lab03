import { useEffect, useRef, useState } from 'react'
import Pusher from 'pusher-js'
import { SAMPLE_DATA_LABEL, SAMPLE_POSTS, SAMPLE_STORIES, SAMPLE_VERIFIED_POST_IDS } from '../data/sampleFeed.ts'
import { useSocialFeed } from '../hooks/useSocialFeed.ts'
import type { PusherConfig, PusherFactory } from '../hooks/usePusherDelta.ts'
import { fetchPosts } from '../lib/api.ts'
import { uploadToCloudinary } from '../lib/cloudinaryUpload.ts'
import { getFirebaseAuth, getIdToken } from '../lib/firebase.ts'
import { createPost, requestSignature } from '../lib/mediaApi.ts'
import type { ImageMimeType } from '../lib/mediaApi.ts'
import { submitEvidencePost } from '../lib/submitEvidencePost.ts'
import type { SubmitDeps } from '../lib/submitEvidencePost.ts'
import type { FeedPost } from '../types/feedActions.ts'
import { EvidenceUploadForm } from './EvidenceUploadForm.tsx'
import type { EvidenceDraft } from './EvidenceUploadForm.tsx'
import { PostStream } from './PostStream.tsx'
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

function isPending(post: FeedPost): boolean {
  return 'pending' in post && post.pending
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
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      // Leaving the page cancels a running upload; the pending card is rolled back.
      controllerRef.current?.abort()
    }
  }, [])

  async function submitPost({ caption, file }: EvidenceDraft): Promise<void> {
    const token = await requireToken()
    const user = getFirebaseAuth().currentUser
    const controller = new AbortController()
    controllerRef.current = controller
    const previewUrl = URL.createObjectURL(file)
    setProgress(undefined)
    try {
      await submitEvidencePost({
        file,
        caption,
        token,
        author: { uid: user?.uid ?? '', username: user?.displayName ?? 'You' },
        previewUrl,
        dispatch,
        deps: createSubmitDeps(apiBaseUrl),
        signal: controller.signal,
        onProgress: setProgress,
      })
    } finally {
      URL.revokeObjectURL(previewUrl)
      setProgress(undefined)
      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
    }
  }

  const usingSamples = status === 'error'
  // A pending post stays visible on top of the sample posts until its submission settles.
  const visiblePosts = usingSamples ? [...posts.filter(isPending), ...SAMPLE_POSTS] : posts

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
          verifiedIds={usingSamples ? SAMPLE_VERIFIED_POST_IDS : undefined}
          {...(progress === undefined ? {} : { pendingProgress: progress })}
        />
      )}
    </section>
  )
}
