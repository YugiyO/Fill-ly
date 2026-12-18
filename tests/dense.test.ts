import { describe, expect, it } from 'vitest'
import { letterbox, matchRegions, patchSwatchHistograms, regionFeatures, type Geo } from '../src/core/dense'
import { rgbToLab } from '../src/core/lab'

// Tiny geometry: 8x8 image, 4x4 grid of 2px patches.
const geo: Geo = { size: 8, grid: 4, patch: 2 }

describe('dense matching', () => {
  it('maps regions to patch features and matches them to the most similar reference patches', () => {
    const dim = 2
    // Line art 8x8: left half = region 1, right half = region 2.
    const w = 8, h = 8
    const ext = new Int32Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) ext[y * w + x] = x < 4 ? 1 : 2
    // Line-art features: left patches point along axis A, right patches along axis B.
    const lineFeat = new Float32Array(16 * dim)
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
      const p = (gy * 4 + gx) * dim
      if (gx < 2) { lineFeat[p] = 1 } else { lineFeat[p + 1] = 1 }
    }
    const lb = letterbox(w, h, geo)
    const rf = regionFeatures(lineFeat, dim, ext, w, h, 2, lb, [0, 1, 6], [0, 1, 1], geo)
    // Reference: the SWAPPED layout (A features on the right) — position must not matter, only similarity.
    const refFeat = new Float32Array(16 * dim)
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
      const p = (gy * 4 + gx) * dim
      if (gx < 2) { refFeat[p + 1] = 1 } else { refFeat[p] = 1 }
    }
    // Reference pixels: left half blue, right half red.
    const rgba = new Uint8ClampedArray(8 * 8 * 4)
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) rgba.set(x < 4 ? [0, 0, 255, 255] : [255, 0, 0, 255], (y * 8 + x) * 4)
    const labs = [rgbToLab(255, 0, 0), rgbToLab(0, 0, 255)] // swatch 0 = red, 1 = blue
    const { hist, valid } = patchSwatchHistograms(rgba, labs, false, geo)
    const best = matchRegions(rf, refFeat, hist, valid, dim, 2, 2, geo, 4, 0.05)
    // Region 1 has axis-A features; the reference's A patches are on the RIGHT (red).
    expect(best[1]).toBe(0)
    expect(best[2]).toBe(1)
  })

  it('falls back to the patch under the label point for tiny regions', () => {
    const dim = 1
    const w = 8, h = 8
    const ext = new Int32Array(w * h).fill(1)
    ext[0] = 2 // 1 pixel region: too small to hit a sample
    const feat = new Float32Array(16).fill(1)
    const rf = regionFeatures(feat, dim, ext, w, h, 2, letterbox(w, h, geo), [0, 4, 0], [0, 4, 0], geo)
    expect(rf.has[2]).toBe(1)
  })
})
