import { expect, it } from 'vitest'
import { computeRegions } from '../src/core/computeRegions'
import { DEFAULT_GEO, letterbox, matchRegions, patchSwatchHistograms, regionFeatures } from '../src/core/dense'
import { denseFeatures, loadDenseModel } from '../src/core/denseModel'
import { computeRegionStats } from '../src/core/regionStats'
import { rgbToLab } from '../src/core/lab'

// Opt-in (downloads a ~25 MB model): RUN_MODEL_TESTS=1 npx vitest run tests/dense-model.test.ts
const run = process.env.RUN_MODEL_TESTS ? it : it.skip

type Shape = { kind: 'circle' | 'rect'; x: number; y: number; w: number; h: number; color: [number, number, number] }
const draw = (w: number, h: number, shapes: Shape[], outline: boolean) => {
  const px = new Uint8ClampedArray(w * h * 4).fill(255)
  const inside = (s: Shape, x: number, y: number) =>
    s.kind === 'rect' ? x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h
      : ((x - s.x) / (s.w / 2)) ** 2 + ((y - s.y) / (s.h / 2)) ** 2 <= 1
  for (const s of shapes) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!inside(s, x, y)) continue
      const edge = !inside(s, x - 2, y) || !inside(s, x + 2, y) || !inside(s, x, y - 2) || !inside(s, x, y + 2)
      if (outline) px.set(edge ? [0, 0, 0, 255] : [255, 255, 255, 255], (y * w + x) * 4)
      else px.set([...s.color, 255], (y * w + x) * 4)
    }
  }
  return px
}
const orange: Shape['color'] = [240, 160, 60], blue: Shape['color'] = [40, 70, 190], green: Shape['color'] = [60, 170, 80], red: Shape['color'] = [220, 40, 40]

// Reference: standing toy character. Line art: same parts, different pose (arms up, legs apart, smaller, shifted).
const ref: Shape[] = [
  { kind: 'rect', x: 98, y: 110, w: 60, h: 80, color: blue },
  { kind: 'rect', x: 60, y: 118, w: 40, h: 30, color: green },
  { kind: 'rect', x: 156, y: 118, w: 40, h: 30, color: green },
  { kind: 'rect', x: 100, y: 190, w: 26, h: 50, color: red },
  { kind: 'rect', x: 130, y: 190, w: 26, h: 50, color: red },
  { kind: 'circle', x: 128, y: 70, w: 80, h: 80, color: orange },
]
const art: Shape[] = [
  { kind: 'rect', x: 90, y: 100, w: 50, h: 70, color: blue },
  { kind: 'rect', x: 50, y: 40, w: 28, h: 56, color: green }, // arm raised
  { kind: 'rect', x: 150, y: 45, w: 28, h: 56, color: green }, // arm raised
  { kind: 'rect', x: 70, y: 170, w: 24, h: 46, color: red },
  { kind: 'rect', x: 136, y: 170, w: 24, h: 46, color: red },
  { kind: 'circle', x: 115, y: 70, w: 64, h: 64, color: orange },
]

/** Nearest-neighbor letterbox into 512x512; padding is transparent (alpha 0) or white. */
const toSquare = (px: Uint8ClampedArray, w: number, h: number, pad: 'transparent' | 'white') => {
  const g = DEFAULT_GEO, lb = letterbox(w, h)
  const out = new Uint8ClampedArray(g.size * g.size * 4)
  if (pad === 'white') out.fill(255)
  for (let y = 0; y < g.size; y++) for (let x = 0; x < g.size; x++) {
    const ix = Math.floor((x - lb.offX) / lb.scale), iy = Math.floor((y - lb.offY) / lb.scale)
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue
    out.set(px.subarray((iy * w + ix) * 4, (iy * w + ix) * 4 + 4), (y * g.size + x) * 4)
  }
  return out
}

run('suggests the right colors for a toy character in a different pose', async () => {
  const W = 256, H = 256
  const refPx = draw(W, H, ref, false), artPx = draw(W, H, art, true)
  const model = await loadDenseModel()
  const fRef = await denseFeatures(model, toSquare(refPx, W, H, 'white'))
  const fArt = await denseFeatures(model, toSquare(artPx, W, H, 'white'))

  const { extended, count } = computeRegions(artPx, W, H, 128, 0, 0, 0)
  const stats = computeRegionStats(extended, W, H, count)
  const lb = letterbox(W, H)
  const rf = regionFeatures(fArt.data, fArt.dim, extended, W, H, count, lb, stats.labelX, stats.labelY)

  const swatches = [orange, blue, green, red]
  const { hist, valid } = patchSwatchHistograms(toSquare(refPx, W, H, 'transparent'), swatches.map((c) => rbl(c)), true)
  const best = matchRegions(rf, fRef.data, hist, valid, fRef.dim, swatches.length, count)

  const names = ['orange', 'blue', 'green', 'red']
  const got: string[] = []
  for (let l = 1; l <= count; l++) {
    if (stats.area[l] === 0 || stats.touchesBorder[l]) continue
    got.push(`region ${l} @(${Math.round(stats.cx[l])},${Math.round(stats.cy[l])}) area ${stats.area[l]} -> ${best[l] >= 0 ? names[best[l]] : 'none'}`)
  }
  console.log(got.join('\n'))
  // head (orange), body (blue) should be right; arms/legs checked by eye in the log.
  const at = (x: number, y: number) => names[best[extended[y * W + x]]]
  expect(at(115, 70)).toBe('orange')
  expect(at(115, 135)).toBe('blue')
}, 240000)

function rbl(c: Shape['color']) { return rgbToLab(c[0], c[1], c[2]) }
