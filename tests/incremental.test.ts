import { describe, expect, it } from 'vitest'
import * as ops from '../src/core/docOps'
import { outlineThickness, renderFill } from '../src/core/fillLayer'
import { dirtyRects, regionBounds } from '../src/core/regionBounds'
import { computeRegionStats, deriveStats } from '../src/core/regionStats'

/** A map of blocky regions with a few ids that are irregular, so boxes overlap. */
function makeMap(w: number, h: number, n: number): Int32Array {
  const m = new Int32Array(w * h)
  let seed = 7
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = 1 + (Math.floor(x / 12) + 7 * Math.floor(y / 9)) % n
  for (let k = 0; k < 200; k++) m[Math.floor(rnd() * w * h)] = 0 // line pixels
  return m
}

describe('partial fill render', () => {
  const w = 80, h = 60, n = 30
  const map = makeMap(w, h, n)
  const bounds = regionBounds(map, w, n)
  const colors = (k: number) => Array.from({ length: n + 1 }, (_, i) => (i % k === 0 && i > 0 ? 0x336699 + i : null))

  it('patching only the changed regions equals a full render', () => {
    for (const showAll of [false, true]) {
      const a = new Set([3, 4, 9])
      const b = new Set([4, 10, 29])
      const image = new Uint8ClampedArray(w * h * 4)
      renderFill(map, colors(3), image, a, showAll, w)
      const changed = [3, 9, 10, 29, 5, 6] // selection changes plus recolored 5 and 6
      const next = colors(3).slice(); next[5] = 0xabcdef; next[6] = null
      for (const r of dirtyRects(changed, bounds, w, h, outlineThickness(w))) renderFill(map, next, image, b, showAll, w, r)
      const full = new Uint8ClampedArray(w * h * 4)
      renderFill(map, next, full, b, showAll, w)
      expect(Array.from(image)).toEqual(Array.from(full))
    }
  })

  it('falls back to the whole image when the boxes cover most of it', () => {
    expect(dirtyRects(Array.from({ length: n }, (_, i) => i + 1), bounds, w, h, 2)).toEqual([{ x0: 0, y0: 0, x1: w, y1: h }])
  })
})

describe('deriveStats', () => {
  it('matches computeRegionStats after merges and deletes', () => {
    const w = 60, h = 40, n = 12
    const map = makeMap(w, h, n)
    const doc = { deleted: new Set([2, 7]), merges: [[1, 5, 8], [3, 4]] }
    const eff = ops.effectiveRegions(map, n, doc)
    const base = computeRegionStats(map, w, h, n)
    const got = deriveStats(base, eff, ops.regionRemap(n, doc))
    const want = computeRegionStats(eff, w, h, n)
    expect(Array.from(got.area)).toEqual(Array.from(want.area))
    for (const k of ['minX', 'minY', 'maxX', 'maxY'] as const) for (let l = 1; l <= n; l++) if (want.area[l] > 0) expect(got.bounds[k][l]).toBe(want.bounds[k][l])
    expect(Array.from(got.touchesBorder)).toEqual(Array.from(want.touchesBorder))
    got.cx.forEach((v, i) => { expect(v).toBeCloseTo(want.cx[i], 6); expect(got.cy[i]).toBeCloseTo(want.cy[i], 6) })
    // The label pixel is inside its region and as near to the centroid as the exact one.
    for (let l = 1; l <= n; l++) {
      if (want.area[l] === 0) continue
      expect(eff[got.labelY[l] * w + got.labelX[l]]).toBe(l)
      const d = (x: number, y: number) => (x - want.cx[l]) ** 2 + (y - want.cy[l]) ** 2
      expect(d(got.labelX[l], got.labelY[l])).toBeCloseTo(d(want.labelX[l], want.labelY[l]), 6)
    }
  })
})
