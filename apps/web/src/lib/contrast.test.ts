import { describe, expect, it } from 'vitest'
import { contrastRatio, parseHexColor, relativeLuminance } from './contrast.ts'

describe('parseHexColor', () => {
  it('reads #rrggbb and #rgb in any case', () => {
    expect(parseHexColor('#1d4ed8')).toEqual([0x1d, 0x4e, 0xd8])
    expect(parseHexColor('#FFF')).toEqual([255, 255, 255])
    expect(parseHexColor(' #000000 ')).toEqual([0, 0, 0])
  })

  it('throws on anything else, naming the value', () => {
    for (const value of ['red', '#12', '#12345', '#gggggg', 'rgb(0 0 0)', '']) {
      expect(() => parseHexColor(value), value).toThrowError(/colour/)
    }
  })
})

describe('relativeLuminance (WCAG 2.2)', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance([0, 0, 0])).toBe(0)
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 10)
  })

  it('uses the sRGB linearisation with the 0.04045 threshold', () => {
    // 10/255 = 0.0392 is below the threshold, so it is divided by 12.92.
    expect(relativeLuminance([10, 10, 10])).toBeCloseTo(10 / 255 / 12.92, 10)
    expect(relativeLuminance([255, 0, 0])).toBeCloseTo(0.2126, 4)
    expect(relativeLuminance([0, 255, 0])).toBeCloseTo(0.7152, 4)
    expect(relativeLuminance([0, 0, 255])).toBeCloseTo(0.0722, 4)
  })
})

describe('contrastRatio', () => {
  it('gives the published ratios of known pairs', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1)
    // The darkest grey that passes 4.5:1 on white, and the classic near miss.
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
    expect(contrastRatio('#959595', '#ffffff')).toBeCloseTo(3.0, 1)
  })

  it('is symmetric', () => {
    expect(contrastRatio('#1d4ed8', '#ffffff')).toBe(contrastRatio('#ffffff', '#1d4ed8'))
  })
})
