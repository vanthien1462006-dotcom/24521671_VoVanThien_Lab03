export type Rgb = readonly [number, number, number]

const HEX_COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

/** Reads `#rgb` or `#rrggbb`. The design tokens use only these forms. */
export function parseHexColor(value: string): Rgb {
  const trimmed = value.trim()
  const match = HEX_COLOUR.exec(trimmed)
  if (!match?.[1]) {
    throw new Error(`Not a hex colour: "${value}"`)
  }
  const digits = match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join('') : match[1]
  return [
    Number.parseInt(digits.slice(0, 2), 16),
    Number.parseInt(digits.slice(2, 4), 16),
    Number.parseInt(digits.slice(4, 6), 16),
  ]
}

function linearise(channel: number): number {
  const srgb = channel / 255
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
}

/** Relative luminance as defined in WCAG 2.2 (sRGB, 0.04045 threshold). */
export function relativeLuminance([red, green, blue]: Rgb): number {
  return 0.2126 * linearise(red) + 0.7152 * linearise(green) + 0.0722 * linearise(blue)
}

/** WCAG contrast ratio `(L1 + 0.05) / (L2 + 0.05)`, from 1 to 21; the order of the colours does not matter. */
export function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(parseHexColor(first))
  const b = relativeLuminance(parseHexColor(second))
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
