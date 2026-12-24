import { createTwoFilesPatch } from 'diff'

export type DiffMatchReason = 'empty-find' | 'no-match' | 'multiple-matches' | 'no-change'

export class DiffMatchError extends Error {
  readonly reason: DiffMatchReason

  constructor(reason: DiffMatchReason) {
    const messages: Record<DiffMatchReason, string> = {
      'empty-find': 'The text to find is empty',
      'no-match': 'The text to find does not occur in the file',
      'multiple-matches': 'The text to find occurs more than once; include more context so it is unique',
      'no-change': 'The replacement is the same as the text it replaces',
    }
    super(messages[reason])
    this.name = 'DiffMatchError'
    this.reason = reason
  }
}

export interface UnifiedDiffInput {
  /** Path relative to the root, shown in the diff headers. */
  path: string
  original: string
  find: string
  replace: string
}

export interface UnifiedDiffResult {
  updated: string
  diff: string
}

/**
 * Replaces the single exact occurrence of `find` (plain text, not a pattern) and returns the
 * new text with a unified diff. Line endings are kept as they are, because only that slice changes.
 */
export function buildUnifiedDiff({ path, original, find, replace }: UnifiedDiffInput): UnifiedDiffResult {
  if (find === '') {
    throw new DiffMatchError('empty-find')
  }
  const index = original.indexOf(find)
  if (index === -1) {
    throw new DiffMatchError('no-match')
  }
  if (original.indexOf(find, index + 1) !== -1) {
    throw new DiffMatchError('multiple-matches')
  }
  if (find === replace) {
    throw new DiffMatchError('no-change')
  }
  const updated = original.slice(0, index) + replace + original.slice(index + find.length)
  const diff = createTwoFilesPatch(`a/${path}`, `b/${path}`, original, updated, undefined, undefined, { context: 3 })
  return { updated, diff }
}
