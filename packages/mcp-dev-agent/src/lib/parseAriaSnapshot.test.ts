import { describe, expect, it } from 'vitest'
import { findRouteViolations, parseAriaSnapshot } from './parseAriaSnapshot.ts'

// Printed on 2026-12-24 by `page.locator('body').ariaSnapshot()` with the installed Playwright 1.66.0
// for a fixture with an unlabelled button, link and image, a skipped level and a second h1.
const FIXTURE_SNAPSHOT = `- banner:
  - heading "Feed" [level=1]
- main:
  - heading "Skipped level" [level=3]
  - button
  - button "Like": ♥
  - link:
    - /url: /a
  - link "Profile":
    - /url: /b
  - img
  - img "Club crest"
  - heading "Second title" [level=1]
  - heading "Stories" [level=2]
  - list:
    - listitem: One`

// The same run, for a page with no problems.
const CLEAN_SNAPSHOT = `- main:
  - heading "Clean" [level=1]
  - heading "Section" [level=2]
  - button "Save"
  - link "Home":
    - /url: /x
  - img "Logo"`

describe('parseAriaSnapshot', () => {
  it('reads role, name, heading level and depth, and skips property lines', () => {
    const nodes = parseAriaSnapshot(FIXTURE_SNAPSHOT)
    expect(nodes.slice(0, 6)).toEqual([
      { role: 'banner', depth: 0 },
      { role: 'heading', name: 'Feed', level: 1, depth: 1 },
      { role: 'main', depth: 0 },
      { role: 'heading', name: 'Skipped level', level: 3, depth: 1 },
      { role: 'button', depth: 1 },
      { role: 'button', name: 'Like', depth: 1 },
    ])
    expect(nodes.some((node) => node.role.startsWith('/'))).toBe(false)
    expect(nodes.at(-1)).toEqual({ role: 'listitem', depth: 2 })
  })

  it('unescapes quoted names and single-quoted YAML keys', () => {
    expect(parseAriaSnapshot('- button "Say \\"hi\\""')).toEqual([{ role: 'button', name: 'Say "hi"', depth: 0 }])
    expect(parseAriaSnapshot(`- 'heading "It''s: here" [level=2]'`)).toEqual([
      { role: 'heading', name: "It's: here", level: 2, depth: 0 },
    ])
  })

  it('treats an empty name as no name', () => {
    expect(parseAriaSnapshot('- link ""')).toEqual([{ role: 'link', depth: 0 }])
  })
})

describe('findRouteViolations', () => {
  it('finds every rule in the fixture snapshot', () => {
    const violations = findRouteViolations(parseAriaSnapshot(FIXTURE_SNAPSHOT))
    expect(violations.map((violation) => [violation.rule, violation.role, violation.name])).toEqual([
      ['heading-level-skip', 'heading', 'Skipped level'],
      ['button-without-name', 'button', undefined],
      ['link-without-name', 'link', undefined],
      ['image-without-name', 'img', undefined],
      ['multiple-h1', 'heading', 'Second title'],
    ])
    expect(violations.every((violation) => violation.message.length > 0)).toBe(true)
    expect(violations.some((violation) => 'name' in violation && violation.name === undefined)).toBe(false)
  })

  it('finds nothing in the clean snapshot', () => {
    expect(findRouteViolations(parseAriaSnapshot(CLEAN_SNAPSHOT))).toEqual([])
  })

  it('allows a first heading below h1 and going back up any number of levels', () => {
    const snapshot = ['- heading "A" [level=2]', '- heading "B" [level=3]', '- heading "C" [level=1]', '- heading "D" [level=2]'].join('\n')
    expect(findRouteViolations(parseAriaSnapshot(snapshot))).toEqual([])
  })
})
