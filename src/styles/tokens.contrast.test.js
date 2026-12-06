import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const MIN_TEXT_CONTRAST = 4.5
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Custom properties declared in the first block whose selector matches `selector`. */
function declarations(selector) {
  const start = css.indexOf(`${selector} {`)
  assert.ok(start >= 0, `selector ${selector} not found in tokens.css`)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
  const result = new Map()
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) result.set(match[1], match[2].trim())
  return result
}

/** Token values for a theme: the light block, overridden by the dark block when `dark` is true. */
function theme(dark) {
  const values = declarations(':root')
  if (dark) for (const [name, value] of declarations(":root[data-theme='dark']")) values.set(name, value)
  return values
}

function resolve(values, name, seen = new Set()) {
  assert.ok(!seen.has(name), `circular reference at ${name}`)
  const raw = values.get(name)
  assert.ok(raw !== undefined, `${name} is not defined`)
  const reference = raw.match(/^var\((--[\w-]+)\)$/)
  return reference ? resolve(values, reference[1], new Set([...seen, name])) : raw
}

function parseColor(value) {
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  assert.ok(hex, `unsupported colour value: ${value}`)
  const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join('') : hex[1]
  return [0, 2, 4].map((offset) => parseInt(digits.slice(offset, offset + 2), 16))
}

function luminance([red, green, blue]) {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(first, second) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}

const pairs = [
  ['--color-bubble-text', '--color-bubble-bg'],
  ['--color-bubble-own-text', '--color-bubble-own-bg'],
]

test('the contrast calculator matches known WCAG values', () => {
  assert.equal(contrast([0, 0, 0], [255, 255, 255]).toFixed(2), '21.00')
  assert.equal(contrast([255, 255, 255], [255, 255, 255]).toFixed(2), '1.00')
  assert.equal(contrast(parseColor('#767676'), parseColor('#ffffff')).toFixed(2), '4.54')
  assert.ok(contrast(parseColor('#777777'), parseColor('#ffffff')) < MIN_TEXT_CONTRAST)
  assert.deepEqual(parseColor('#fff'), [255, 255, 255])
})

test('the four bubble tokens exist in the light and the dark theme', () => {
  for (const dark of [false, true]) {
    const values = theme(dark)
    for (const name of pairs.flat()) assert.ok(values.has(name), `${name} missing (${dark ? 'dark' : 'light'})`)
  }
})

for (const dark of [false, true]) {
  for (const [text, background] of pairs) {
    test(`${text} on ${background} is at least 4.5:1 in the ${dark ? 'dark' : 'light'} theme`, () => {
      const values = theme(dark)
      const ratio = contrast(parseColor(resolve(values, text)), parseColor(resolve(values, background)))
      assert.ok(ratio >= MIN_TEXT_CONTRAST, `${text} on ${background}: ${ratio.toFixed(2)}:1`)
    })
  }
}

test("a bubble does not blend into the page: own and other bubbles differ from each other", () => {
  for (const dark of [false, true]) {
    const values = theme(dark)
    assert.notEqual(resolve(values, '--color-bubble-bg'), resolve(values, '--color-bubble-own-bg'))
  }
})
