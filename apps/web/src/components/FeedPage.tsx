import Pusher from 'pusher-js'
import { SAMPLE_DATA_LABEL, SAMPLE_POSTS, SAMPLE_STORIES, SAMPLE_VERIFIED_POST_IDS } from '../data/sampleFeed.ts'
import { useSocialFeed } from '../hooks/useSocialFeed.ts'
import type { PusherConfig, PusherFactory } from '../hooks/usePusherDelta.ts'
import { fetchPosts } from '../lib/api.ts'
import { uploadToCloudinary } from '../lib/cloudinaryUpload.ts'
import { getIdToken } from '../lib/firebase.ts'
import { createPost, requestSignature } from '../lib/mediaApi.ts'
import type { ImageMimeType } from '../lib/mediaApi.ts'
import { EvidenceUploadForm } from './EvidenceUploadForm.tsx'
import type { EvidenceDraft } from './EvidenceUploadForm.tsx'
import type { UploadHandlers } from './ImageUpload.tsx'
import { PostStream } from './PostStream.tsx'
import { StoriesStrip } from './StoriesStrip.tsx'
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

export function FeedPage({ signedIn, apiBaseUrl, pusherConfig }: FeedPageProps) {
  const { posts, status, addPost } = useSocialFeed({
    load: (signal) => fetchPosts({ signal, baseUrl: apiBaseUrl }),
    pusherConfig,
    createPusher,
  })

  /** Step 1 and 2: ask the API for a signature, then send the file straight to Cloudinary. */
  async function uploadImage(file: File, { signal, onProgress }: UploadHandlers): Promise<string> {
    const mimeType = toImageMimeType(file.type)
    if (mimeType === undefined) {
      throw new Error('Unsupported image type')
    }
    const token = await requireToken()
    const signed = await requestSignature({ mimeType, size: file.size, token, signal, baseUrl: apiBaseUrl })
    return uploadToCloudinary({ file, signed, signal, onProgress })
  }

  /** Step 3: store the CDN URL with the caption, then show the post. */
  async function submitPost(draft: EvidenceDraft): Promise<void> {
    const token = await requireToken()
    const post = await createPost({ ...draft, token, baseUrl: apiBaseUrl })
    addPost(post)
  }

  const usingSamples = status === 'error'
  const visiblePosts = usingSamples ? SAMPLE_POSTS : posts

  return (
    <section className={styles.page} aria-label="Evidence feed">
      <p className={styles.label}>{SAMPLE_DATA_LABEL} Stories are always sample data.</p>
      <StoriesStrip stories={SAMPLE_STORIES} />
      <EvidenceUploadForm signedIn={signedIn} upload={uploadImage} onSubmit={submitPost} />
      {status === 'loading' ? <output className={styles.notice}>Loading posts…</output> : null}
      {usingSamples ? (
        <output className={styles.notice}>
          The API could not be reached, so these posts are sample data. {SAMPLE_DATA_LABEL}
        </output>
      ) : null}
      {status === 'loading' ? null : (
        <PostStream posts={visiblePosts} verifiedIds={usingSamples ? SAMPLE_VERIFIED_POST_IDS : undefined} />
      )}
    </section>
  )
}
