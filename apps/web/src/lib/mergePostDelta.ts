import type { Post } from '../types/post.ts'

/**
 * Applies one realtime insert to the feed. A new `_id` is prepended; a known
 * `_id` returns the same array so React can skip the update. Never mutates.
 */
export function mergePostDelta(prev: readonly Post[], doc: Post): readonly Post[] {
  if (prev.some((post) => post._id === doc._id)) {
    return prev
  }
  return [doc, ...prev]
}
