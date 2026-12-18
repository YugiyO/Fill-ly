import { LINE_L, rgbToLab, type Lab } from './lab'

/** Geometry of the dense feature grid: images are letterboxed into size x size, split into patches. */
export interface Geo { size: number; grid: number; patch: number }
export const DEFAULT_GEO: Geo = { size: 512, grid: 32, patch: 16 }

export interface Letterbox { scale: number; offX: number; offY: number }
export function letterbox(w: number, h: number, geo: Geo = DEFAULT_GEO): Letterbox {
  const scale = geo.size / Math.max(w, h)
  return { scale, offX: (geo.size - w * scale) / 2, offY: (geo.size - h * scale) / 2 }
}

/**
 * One L2-normalized feature per region: the mean of the patch features that fall inside it
 * (2x2 samples per patch). Regions too small to hit a patch use the patch under their label point.
 * `feat` = grid*grid patches x dim, row-major, each L2-normalized.
 */
export function regionFeatures(
  feat: Float32Array,
  dim: number,
  ext: Int32Array,
  w: number,
  h: number,
  count: number,
  lb: Letterbox,
  labelX: ArrayLike<number>,
  labelY: ArrayLike<number>,
  geo: Geo = DEFAULT_GEO,
): { data: Float32Array; has: Uint8Array } {
  const acc = new Float32Array((count + 1) * dim)
  const wt = new Float32Array(count + 1)
  for (let gy = 0; gy < geo.grid; gy++) {
    for (let gx = 0; gx < geo.grid; gx++) {
      const p = (gy * geo.grid + gx) * dim
      for (let sy = 0; sy < 2; sy++) {
        for (let sx = 0; sx < 2; sx++) {
          const ix = Math.floor(((gx + (sx + 0.5) / 2) * geo.patch - lb.offX) / lb.scale)
          const iy = Math.floor(((gy + (sy + 0.5) / 2) * geo.patch - lb.offY) / lb.scale)
          if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue
          const l = ext[iy * w + ix]
          if (l <= 0) continue
          const o = l * dim
          for (let d = 0; d < dim; d++) acc[o + d] += 0.25 * feat[p + d]
          wt[l] += 0.25
        }
      }
    }
  }
  const has = new Uint8Array(count + 1)
  for (let l = 1; l <= count; l++) {
    const o = l * dim
    if (wt[l] < 0.5) {
      // Tiny region: take the patch under its label point instead.
      const gx = Math.min(geo.grid - 1, Math.max(0, Math.floor((labelX[l] * lb.scale + lb.offX) / geo.patch)))
      const gy = Math.min(geo.grid - 1, Math.max(0, Math.floor((labelY[l] * lb.scale + lb.offY) / geo.patch)))
      if (wt[l] === 0 && !(labelX[l] >= 0 && labelY[l] >= 0)) continue
      const p = (gy * geo.grid + gx) * dim
      for (let d = 0; d < dim; d++) acc[o + d] = feat[p + d]
    }
    let n = 0
    for (let d = 0; d < dim; d++) n += acc[o + d] * acc[o + d]
    n = Math.sqrt(n)
    if (n > 0) { for (let d = 0; d < dim; d++) acc[o + d] /= n; has[l] = 1 }
  }
  return { data: acc, has }
}

/**
 * For every patch of the (letterboxed, transparent-padded) reference, the share of each palette
 * swatch among its usable pixels. Patches without enough usable pixels (background, outlines) are invalid.
 */
export function patchSwatchHistograms(
  rgba: Uint8ClampedArray | Uint8Array,
  swatchLabs: Lab[],
  ignoreWhite: boolean,
  geo: Geo = DEFAULT_GEO,
): { hist: Float32Array; valid: Uint8Array } {
  const S = swatchLabs.length
  const P = geo.grid * geo.grid
  const hist = new Float32Array(P * S)
  const total = new Float32Array(P)
  for (let y = 0; y < geo.size; y++) {
    for (let x = 0; x < geo.size; x++) {
      const i = (y * geo.size + x) * 4
      if (rgba[i + 3] < 128) continue
      const lab = rgbToLab(rgba[i], rgba[i + 1], rgba[i + 2])
      if (lab[0] < LINE_L) continue
      if (ignoreWhite && lab[0] > 92 && Math.hypot(lab[1], lab[2]) < 12) continue
      let best = 0, bd = Infinity
      for (let s = 0; s < S; s++) {
        const d = (lab[0] - swatchLabs[s][0]) ** 2 + (lab[1] - swatchLabs[s][1]) ** 2 + (lab[2] - swatchLabs[s][2]) ** 2
        if (d < bd) { bd = d; best = s }
      }
      const p = Math.floor(y / geo.patch) * geo.grid + Math.floor(x / geo.patch)
      hist[p * S + best]++
      total[p]++
    }
  }
  const valid = new Uint8Array(P)
  const need = 0.25 * geo.patch * geo.patch
  for (let p = 0; p < P; p++) {
    if (total[p] >= need) {
      valid[p] = 1
      for (let s = 0; s < S; s++) hist[p * S + s] /= total[p]
    }
  }
  return { hist, valid }
}

/**
 * For each region, the swatch index voted by the reference patches most similar to it
 * (softmax-weighted top-k by cosine similarity), counting only patches whose single most similar region is
 * this one (mutualTop = 1; 0 turns the filter off). -1 when nothing usable.
 */
export function matchRegions(
  region: { data: Float32Array; has: Uint8Array },
  ref: Float32Array,
  hist: Float32Array,
  valid: Uint8Array,
  dim: number,
  swatches: number,
  count: number,
  geo: Geo = DEFAULT_GEO,
  topK = 4,
  temperature = 0.05,
  mutualTop = 1,
): Int32Array {
  const P = geo.grid * geo.grid
  const cand: number[] = []
  for (let p = 0; p < P; p++) if (valid[p]) cand.push(p)
  const out = new Int32Array(count + 1).fill(-1)
  if (cand.length === 0 || swatches === 0) return out
  // Region x candidate-patch similarities.
  const C = cand.length
  const simAll = new Float32Array((count + 1) * C)
  for (let l = 1; l <= count; l++) {
    if (!region.has[l]) continue
    const o = l * dim
    for (let c = 0; c < C; c++) {
      const q = cand[c] * dim
      let dot = 0
      for (let d = 0; d < dim; d++) dot += region.data[o + d] * ref[q + d]
      simAll[l * C + c] = dot
    }
  }
  // Mutual filter: a patch may only vote for region l if l is among that patch's mutualTop most similar regions.
  const allowed = new Uint8Array((count + 1) * C).fill(1)
  if (mutualTop > 0) {
    const regs: number[] = []
    for (let l = 1; l <= count; l++) if (region.has[l]) regs.push(l)
    for (let c = 0; c < C; c++) {
      regs.sort((x, y) => simAll[y * C + c] - simAll[x * C + c])
      for (let r = mutualTop; r < regs.length; r++) allowed[regs[r] * C + c] = 0
    }
  }
  const order: number[] = []
  for (let l = 1; l <= count; l++) {
    if (!region.has[l]) continue
    order.length = 0
    for (let c = 0; c < C; c++) if (allowed[l * C + c]) order.push(c)
    if (order.length === 0) for (let c = 0; c < C; c++) order.push(c) // nothing mutual: fall back to plain matching
    order.sort((x, y) => simAll[l * C + y] - simAll[l * C + x])
    const k = Math.min(topK, order.length)
    const top = simAll[l * C + order[0]]
    const votes = new Float32Array(swatches)
    for (let t = 0; t < k; t++) {
      const wgt = Math.exp((simAll[l * C + order[t]] - top) / temperature)
      const p = cand[order[t]]
      for (let s = 0; s < swatches; s++) votes[s] += wgt * hist[p * swatches + s]
    }
    let best = 0
    for (let s = 1; s < swatches; s++) if (votes[s] > votes[best]) best = s
    out[l] = best
  }
  return out
}
