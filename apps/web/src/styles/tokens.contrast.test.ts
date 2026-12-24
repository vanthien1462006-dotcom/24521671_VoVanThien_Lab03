import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../lib/contrast.ts'

// A plain file read: Vitest serves CSS imports, `?raw` included, as empty strings, and jsdom's URL
// class is not accepted by node:fs.
const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8')

/** The `--color-*` hex declarations of the first top-level `:root` block. */
function lightTokens(source: string): Map<string, string> {
  const block = /^:root\s*\{([^}]*)\}/m.exec(source)?.[1]
  if (block === undefined) {
    throw new Error('tokens.css has no top-level :root block')
  }
  const tokens = new Map<string, string>()
  for (const match of block.matchAll(/(--color-[a-z-]+)\s*:\s*(#[0-9a-f]{3,6})\s*;/gi)) {
    if (match[1] && match[2]) {
      tokens.set(match[1], match[2])
    }
  }
  return tokens
}

/** WCAG 2.2: 4.5:1 for normal text (1.4.3), 3:1 for UI components and focus indicators (1.4.11). */
const TEXT = 4.5
const UI = 3

/** Every foreground and background pair the stylesheets use, with the ratio it must reach. */
const PAIRS: ReadonlyArray<readonly [foreground: string, background: string, minimum: number]> = [
  ['--color-text', '--color-bg', TEXT],
  ['--color-text', '--color-surface', TEXT],
  ['--color-text-muted', '--color-bg', TEXT],
  ['--color-text-muted', '--color-surface', TEXT],
  ['--color-error', '--color-bg', TEXT],
  ['--color-error', '--color-surface', TEXT],
  ['--color-primary', '--color-bg', TEXT],
  ['--color-primary', '--color-surface', TEXT],
  ['--color-on-primary', '--color-primary', TEXT],
  ['--color-border', '--color-bg', UI],
  ['--color-border', '--color-surface', UI],
  ['--color-focus', '--color-bg', UI],
  ['--color-focus', '--color-surface', UI],
]

describe('design token contrast (light theme)', () => {
  const tokens = lightTokens(css)

  it('declares every token the pairs use', () => {
    for (const [foreground, background] of PAIRS) {
      expect(tokens.has(foreground), foreground).toBe(true)
      expect(tokens.has(background), background).toBe(true)
    }
  })

  it.each(PAIRS)('%s on %s reaches %s:1', (foreground, background, minimum) => {
    const ratio = contrastRatio(tokens.get(foreground) ?? '', tokens.get(background) ?? '')
    expect(ratio).toBeGreaterThanOrEqual(minimum)
  })
})
