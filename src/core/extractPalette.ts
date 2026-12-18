import { packRgb } from './color'
import { labToRgb, LINE_L, rgbToLab, type Lab } from './lab'
import type { Swatch } from './swatch'

export interface PaletteOptions {
  k: number
  ignoreWhite: boolean
  /** Keep only dark (outline) pixels instead of excluding them. */
  onlyDark?: boolean
}

export const DEFAULT_PALETTE_OPTS: PaletteOptions = { k: 12, ignoreWhite: true }

/** k-means in Lab space. Samples at most ~20k pixels; deterministic (seeded). */
export function extractPalette(rgba: Uint8ClampedArray | Uint8Array, opts: PaletteOptions): Swatch[] {
  const total = rgba.length / 4
  const step = Math.max(1, Math.floor(total / 20000))
  const pts: Lab[] = []
  for (let i = 0; i < total; i += step) {
    const p = i * 4
    if (rgba[p + 3] < 128) continue
    const lab = rgbToLab(rgba[p], rgba[p + 1], rgba[p + 2])
    const chroma = Math.hypot(lab[1], lab[2])
    if (opts.ignoreWhite && lab[0] > 92 && chroma < 12) continue
    if (opts.onlyDark ? lab[0] >= LINE_L : lab[0] < LINE_L) continue
    pts.push(lab)
  }
  const k = Math.min(opts.k, pts.length)
  if (k === 0) return []

  let seed = 12345
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
  const d2 = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

  // k-means++ init
  const centers: Lab[] = [pts[Math.floor(rnd() * pts.length)]]
  const dist = new Float64Array(pts.length).fill(Infinity)
  while (centers.length < k) {
    let sum = 0
    const c = centers[centers.length - 1]
    for (let i = 0; i < pts.length; i++) { dist[i] = Math.min(dist[i], d2(pts[i], c)); sum += dist[i] }
    let r = rnd() * sum, pick = 0
    for (let i = 0; i < pts.length; i++) { r -= dist[i]; if (r <= 0) { pick = i; break } }
    centers.push(pts[pick])
  }

  const assign = new Int32Array(pts.length)
  for (let iter = 0; iter < 15; iter++) {
    for (let i = 0; i < pts.length; i++) {
      let best = 0, bd = Infinity
      for (let c = 0; c < k; c++) { const d = d2(pts[i], centers[c]); if (d < bd) { bd = d; best = c } }
      assign[i] = best
    }
    const sums = Array.from({ length: k }, () => [0, 0, 0, 0])
    for (let i = 0; i < pts.length; i++) {
      const s = sums[assign[i]]
      s[0] += pts[i][0]; s[1] += pts[i][1]; s[2] += pts[i][2]; s[3]++
    }
    for (let c = 0; c < k; c++) if (sums[c][3] > 0) centers[c] = [sums[c][0] / sums[c][3], sums[c][1] / sums[c][3], sums[c][2] / sums[c][3]]
  }

  const counts = new Array<number>(k).fill(0)
  for (let i = 0; i < assign.length; i++) counts[assign[i]]++
  return centers
    .map((c, i): Swatch => {
      const [r, g, b] = labToRgb(c)
      return { color: packRgb(r, g, b), share: counts[i] / pts.length }
    })
    .filter((s) => s.share > 0)
    .sort((a, b) => b.share - a.share)
}

/** Every distinct opaque color in the image with its pixel count, most frequent first. */
export function uniqueColors(rgba: Uint8ClampedArray | Uint8Array): { color: number; count: number }[] {
  const counts = new Map<number, number>()
  for (let p = 0; p < rgba.length; p += 4) {
    if (rgba[p + 3] < 128) continue
    const c = packRgb(rgba[p], rgba[p + 1], rgba[p + 2])
    counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  return [...counts].map(([color, count]) => ({ color, count })).sort((a, b) => b.count - a.count)
}
