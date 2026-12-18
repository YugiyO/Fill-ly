import { describe, expect, it } from 'vitest'
import { extendLabels } from '../src/core/extendLabels'
import { renderFill } from '../src/core/fillLayer'
import { createHistory, pushState, redo, undo } from '../src/core/history'

describe('extendLabels', () => {
  it('grows regions into line pixels by the given px', () => {
    // 1 | 0 0 0 | 2  (line is 3px wide)
    const labels = Int32Array.from([1, 0, 0, 0, 2])
    expect(Array.from(extendLabels(labels, 5, 1, 1))).toEqual([1, 1, 0, 2, 2])
    expect(Array.from(extendLabels(labels, 5, 1, 2)).every((v) => v !== 0)).toBe(true)
  })
})

describe('renderFill', () => {
  it('writes color table, leaving uncolored transparent', () => {
    const out = new Uint8ClampedArray(8)
    renderFill(Int32Array.from([1, 2]), [null, 0xff8000, null], out)
    expect(Array.from(out)).toEqual([255, 128, 0, 255, 0, 0, 0, 0])
  })
})

describe('history', () => {
  it('undoes and redoes', () => {
    let h = createHistory(0)
    h = pushState(pushState(h, 1), 2)
    h = undo(h)
    expect(h.present).toBe(1)
    h = redo(h)
    expect(h.present).toBe(2)
    expect(pushState(undo(h), 9).future).toEqual([])
  })
})

import { remapColors } from '../src/core/remapColors'
describe('remapColors', () => {
  it('carries colors to the overlapping new region', () => {
    const oldExt = Int32Array.from([1, 1, 1, 2, 2, 2])
    // new map splits old region 1 in two; region 2 shrinks
    const newExt = Int32Array.from([1, 1, 2, 3, 3, 3])
    const out = remapColors(oldExt, [null, 0xff0000, 0x00ff00], newExt, 3)
    expect(out).toEqual([null, 0xff0000, 0xff0000, 0x00ff00])
  })
})

import { extractPalette } from '../src/core/extractPalette'
import { labToRgb, rgbToLab } from '../src/core/lab'
import { mergeSmallAndExtend } from '../src/core/mergeSmall'
describe('palette', () => {
  it('Lab round-trips', () => {
    const [r, g, b] = labToRgb(rgbToLab(200, 80, 40))
    expect([r, g, b].map((v, i) => Math.abs(v - [200, 80, 40][i]) <= 1)).toEqual([true, true, true])
  })
  it('finds dominant colors and ignores white', () => {
    const px = new Uint8ClampedArray(400 * 4)
    for (let i = 0; i < 400; i++) {
      const c = i < 200 ? [255, 255, 255] : i < 300 ? [255, 0, 0] : [0, 0, 255]
      px.set([...c, 255], i * 4)
    }
    const sw = extractPalette(px, { k: 2, ignoreWhite: true })
    expect(sw.map((s) => s.color).sort()).toEqual([0x0000ff, 0xff0000].sort())
  })
})
describe('mergeSmallAndExtend', () => {
  it('absorbs a tiny region into a neighbor and compacts ids', () => {
    // region1 (3px) | line | region2 (1px, tiny) | line | region3 (3px)
    const labels = Int32Array.from([1, 1, 1, 0, 2, 0, 3, 3, 3])
    const { extended, count } = mergeSmallAndExtend(labels, 3, 9, 1, 2, 1)
    expect(count).toBe(2)
    expect(Array.from(extended).every((v) => v > 0)).toBe(true)
    expect(extended[4]).toBeGreaterThan(0)
  })
})

import { uniqueColors } from '../src/core/extractPalette'
describe('uniqueColors', () => {
  it('counts distinct colors, most frequent first, skipping transparent', () => {
    const px = Uint8ClampedArray.from([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 9, 9, 9, 0])
    expect(uniqueColors(px)).toEqual([{ color: 0xff0000, count: 2 }, { color: 0x0000ff, count: 1 }])
  })
})

import { categorizeSwatches } from '../src/core/paletteGroups'
describe('categorizeSwatches', () => {
  it('splits a hue family into base / light / shadow', () => {
    const sw = [
      { color: 0xc03030, share: 0.5 }, // red base
      { color: 0xf08080, share: 0.2 }, // lighter red
      { color: 0x601010, share: 0.2 }, // darker red
      { color: 0x3050c0, share: 0.1 }, // blue (own family, base)
    ]
    const c = categorizeSwatches(sw)
    expect(c.base.map((s) => s.color)).toEqual([0xc03030, 0x3050c0])
    expect(c.light.map((s) => s.color)).toEqual([0xf08080])
    expect(c.shadow.map((s) => s.color)).toEqual([0x601010])
  })
})

import { autoGroupByColor } from '../src/core/autoGroup'
describe('autoGroupByColor', () => {
  const table = [null, 0xff0000, 0x00ff00, 0xff0000, null, 0xff0000]
  it('groups same-colored regions and merges touching groups', () => {
    expect(autoGroupByColor([[3, 4]], table)).toEqual([[1, 3, 4, 5]])
  })
  it('only touches the given colors', () => {
    expect(autoGroupByColor([], table, new Set([0x00ff00]))).toEqual([])
    expect(autoGroupByColor([], table, new Set([0xff0000]))).toEqual([[1, 3, 5]])
  })
})
