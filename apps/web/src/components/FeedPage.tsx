import Pusher from 'pusher-js'
import { useState } from 'react'
import { SAMPLE_DATA_LABEL, SAMPLE_POSTS, SAMPLE_STORIES } from '../data/sampleFeed.ts'
import { useSocialFeed } from '../hooks/useSocialFeed.ts'
import type { PusherConfig, PusherFactory } from '../hooks/usePusherDelta.ts'
import { fetchPosts } from '../lib/api.ts'
import { EvidenceUploadForm } from './EvidenceUploadForm.tsx'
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

const UPLOAD_NOT_CONNECTED = 'Uploading is not connected yet. Nothing was sent.'

export function FeedPage({ signedIn, apiBaseUrl, pusherConfig }: FeedPageProps) {
  const [notice, setNotice] = useState<string | null>(null)
  const { posts, status } = useSocialFeed({
    load: (signal) => fetchPosts({ signal, baseUrl: apiBaseUrl }),
    pusherConfig,
    createPusher,
  })

  const usingSamples = status === 'error'
  const visiblePosts = usingSamples ? SAMPLE_POSTS : posts

  return (
    <section className={styles.page} aria-label="Evidence feed">
      <p className={styles.label}>{SAMPLE_DATA_LABEL} Stories are always sample data.</p>
      <StoriesStrip stories={SAMPLE_STORIES} />
      <EvidenceUploadForm
        signedIn={signedIn}
        onSubmit={() => {
          setNotice(UPLOAD_NOT_CONNECTED)
        }}
      />
      {notice ? <output className={styles.notice}>{notice}</output> : null}
      {status === 'loading' ? <output className={styles.notice}>Loading posts…</output> : null}
      {usingSamples ? (
        <output className={styles.notice}>
          The API could not be reached, so these posts are sample data. {SAMPLE_DATA_LABEL}
        </output>
      ) : null}
      {status === 'loading' ? null : <PostStream posts={visiblePosts} />}
    </section>
  )
}
