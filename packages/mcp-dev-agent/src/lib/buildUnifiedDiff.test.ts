import { describe, expect, it } from 'vitest'
import { buildUnifiedDiff, DiffMatchError } from './buildUnifiedDiff.ts'

const original = ['export function Like() {', '  return <button>♥</button>', '}', ''].join('\n')

describe('buildUnifiedDiff', () => {
  it('replaces one exact match and returns the new text with a unified diff', () => {
    const result = buildUnifiedDiff({
      path: 'apps/web/src/Like.tsx',
      original,
      find: '<button>♥</button>',
      replace: '<button type="button" aria-label="Like">♥</button>',
    })
    expect(result.updated).toBe(original.replace('<button>♥</button>', '<button type="button" aria-label="Like">♥</button>'))
    const lines = result.diff.split('\n')
    expect(lines).toContain('--- a/apps/web/src/Like.tsx')
    expect(lines).toContain('+++ b/apps/web/src/Like.tsx')
    expect(lines).toContain('-  return <button>♥</button>')
    expect(lines).toContain('+  return <button type="button" aria-label="Like">♥</button>')
    expect(lines.some((line) => line.startsWith('@@ -1,3 +1,3 @@'))).toBe(true)
  })

  it('treats find as plain text, not a pattern, and replace without $ substitutions', () => {
    const text = 'const a = "(x)$1"\n'
    const result = buildUnifiedDiff({ path: 'a.ts', original: text, find: '"(x)$1"', replace: '"$&"' })
    expect(result.updated).toBe('const a = "$&"\n')
  })

  it('keeps CRLF line endings', () => {
    const crlf = 'line one\r\nline two\r\nline three\r\n'
    const result = buildUnifiedDiff({ path: 'a.txt', original: crlf, find: 'two', replace: '2' })
    expect(result.updated).toBe('line one\r\nline 2\r\nline three\r\n')
    expect(result.diff).toContain('-line two\r')
    expect(result.diff).toContain('+line 2\r')
  })

  it('throws when find is empty, absent or found more than once', () => {
    const cases = [
      { find: '', reason: 'empty-find' },
      { find: '<a>', reason: 'no-match' },
      { find: 'button', reason: 'multiple-matches' },
    ] as const
    for (const { find, reason } of cases) {
      let caught: unknown
      try {
        buildUnifiedDiff({ path: 'a.tsx', original, find, replace: 'x' })
      } catch (error) {
        caught = error
      }
      expect(caught, find).toBeInstanceOf(DiffMatchError)
      expect((caught as DiffMatchError).reason).toBe(reason)
    }
  })

  it('throws when the replacement changes nothing', () => {
    expect(() => buildUnifiedDiff({ path: 'a.tsx', original, find: '}', replace: '}' })).toThrow(DiffMatchError)
  })
})
