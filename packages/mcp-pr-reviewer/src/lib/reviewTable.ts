/**
 * Builds the review comment. Everything the model or a tool wrote is escaped data: it can
 * neither break the table, mention a person, add HTML nor turn into an approval. The fixed
 * sign-off line always ends the body.
 */

/**
 * Maximum body length (D41). GitHub's documentation states no limit; the REST API answers 422
 * "body is too long (maximum is 65536 characters)", and community measurements report a
 * 262,144-byte UTF-8 limit (github.com/orgs/community/discussions/27190). `String.length`
 * counts UTF-16 units, at least one per code point and at most 4 bytes each, so this cap
 * keeps the body within both.
 */
export const MAX_COMMENT_CHARS = 65_536
export const SIGN_OFF = 'Automated review. A human maintainer must approve before merge.'
const MAX_SUMMARY_CHARS = 4_000

export type FindingResult = 'pass' | 'fail' | 'warn' | 'info'

export interface ReviewFinding {
  /** A file path or a route. */
  target: string
  check: string
  result: FindingResult
  detail: string
}

function neutralise(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/@(?=\w)/g, '@\u200b')
}

/** One table cell: no pipe, backtick or line break can escape it. */
export function escapeCell(text: string): string {
  return neutralise(text)
    .replace(/\r?\n|\r/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '\\`')
}

/** One quoted summary line: inline Markdown and a leading block marker are escaped. */
function escapeSummaryLine(line: string): string {
  const inline = neutralise(line).replace(/([\\`*_[\]|])/g, '\\$1')
  return /^(#|-|\+|\d+\.)/.test(inline) ? `\\${inline}` : inline
}

function row(finding: ReviewFinding): string {
  return `| ${escapeCell(finding.target)} | ${escapeCell(finding.check)} | ${escapeCell(finding.result)} | ${escapeCell(finding.detail)} |`
}

/** The Markdown comment body: title, table, quoted model summary, sign-off. Never over the cap. */
export function formatReviewTable(findings: readonly ReviewFinding[], summary: string): string {
  const head = ['## Automated PR review', '']
  const tableHead = ['| File or route | Check | Result | Detail |', '| --- | --- | --- | --- |']
  const trimmed = summary.trim().slice(0, MAX_SUMMARY_CHARS)
  const summaryBlock =
    trimmed === '' ? [] : ['', '**Model summary** (model text, not an approval):', '', ...trimmed.split(/\r?\n/).map((line) => `> ${escapeSummaryLine(line)}`)]
  const tail = ['', SIGN_OFF, '']

  if (findings.length === 0) {
    return [...head, 'No findings.', ...summaryBlock, ...tail].join('\n')
  }

  const fixed = [...head, ...tableHead, ...summaryBlock, ...tail].join('\n').length
  // Room for the "left out" line, should it be needed.
  const reserve = 80
  const rows: string[] = []
  let used = fixed
  for (const finding of findings) {
    const line = row(finding)
    if (used + line.length + 1 + reserve > MAX_COMMENT_CHARS) {
      break
    }
    rows.push(line)
    used += line.length + 1
  }
  const omitted = findings.length - rows.length
  const note = omitted > 0 ? ['', `${omitted} more findings were left out to stay within GitHub's comment limit.`] : []
  return [...head, ...tableHead, ...rows, ...note, ...summaryBlock, ...tail].join('\n')
}
