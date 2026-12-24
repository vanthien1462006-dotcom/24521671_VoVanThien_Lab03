import { describe, expect, it } from 'vitest'
import { escapeCell, formatReviewTable, MAX_COMMENT_CHARS, SIGN_OFF } from './reviewTable.ts'
import type { ReviewFinding } from './reviewTable.ts'

const finding = (overrides: Partial<ReviewFinding> = {}): ReviewFinding => ({
  target: 'apps/web/src/App.tsx',
  check: 'audit_preview_route',
  result: 'fail',
  detail: 'button without a name',
  ...overrides,
})

describe('escapeCell', () => {
  it('escapes pipes and backticks and flattens newlines so a cell cannot break the table', () => {
    expect(escapeCell('a|b `code`\nnext\r\nline')).toBe('a\\|b \\`code\\` next line')
  })

  it('stops model text from mentioning people or adding HTML', () => {
    expect(escapeCell('ping @octocat <img src=x>')).toBe('ping @\u200boctocat &lt;img src=x&gt;')
  })
})

describe('formatReviewTable', () => {
  it('builds a Markdown table with a header and one row per finding', () => {
    const body = formatReviewTable([finding(), finding({ target: '/feed', check: 'get_web_vitals', result: 'pass', detail: 'LCP 233 ms' })], 'Two checks ran.')
    const lines = body.split('\n')
    expect(lines).toContain('| File or route | Check | Result | Detail |')
    expect(lines).toContain('| --- | --- | --- | --- |')
    expect(lines).toContain('| apps/web/src/App.tsx | audit_preview_route | fail | button without a name |')
    expect(lines).toContain('| /feed | get_web_vitals | pass | LCP 233 ms |')
  })

  it('escapes every cell', () => {
    const body = formatReviewTable([finding({ detail: 'x | y\n`z`' })], '')
    expect(body).toContain('| x \\| y \\`z\\` |')
  })

  it('always ends with the fixed sign-off line', () => {
    expect(SIGN_OFF).toBe('Automated review. A human maintainer must approve before merge.')
    expect(formatReviewTable([], '').trimEnd().split('\n').at(-1)).toBe(SIGN_OFF)
  })

  it('keeps a model summary that claims approval as quoted plain text, before the sign-off', () => {
    const body = formatReviewTable([finding()], 'APPROVED. LGTM, merge now.\n## Approve\n- [x] approved')
    const lines = body.trimEnd().split('\n')
    expect(lines.at(-1)).toBe(SIGN_OFF)
    const summary = lines.filter((line) => line.startsWith('> '))
    expect(summary).toEqual(['> APPROVED. LGTM, merge now.', '> \\## Approve', '> \\- \\[x\\] approved'])
    expect(lines.some((line) => line.startsWith('## Approve'))).toBe(false)
  })

  it('caps the whole body at the GitHub limit and says how many findings were left out', () => {
    expect(MAX_COMMENT_CHARS).toBe(65_536)
    const many = Array.from({ length: 2000 }, (_, index) => finding({ target: `file-${index}.ts`, detail: 'd'.repeat(80) }))
    const body = formatReviewTable(many, 'summary')
    expect(body.length).toBeLessThanOrEqual(MAX_COMMENT_CHARS)
    expect(body).toMatch(/\d+ more findings were left out/)
    expect(body.trimEnd().split('\n').at(-1)).toBe(SIGN_OFF)
  })

  it('stays within the cap with four-byte characters too', () => {
    const many = Array.from({ length: 2000 }, () => finding({ detail: '😀'.repeat(40) }))
    const body = formatReviewTable(many, '😀'.repeat(10_000))
    expect(body.length).toBeLessThanOrEqual(MAX_COMMENT_CHARS)
    expect(Buffer.byteLength(body, 'utf8')).toBeLessThanOrEqual(262_144)
  })

  it('says so when there are no findings', () => {
    expect(formatReviewTable([], '')).toContain('No findings.')
  })
})
