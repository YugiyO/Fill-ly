import { expect, it } from 'vitest'
import { blendPredictor, evaluate, makeRng, makeSplits, memoryFromScenes, memoryPredictor, reviewMemory, withoutSources, type Scene } from '../tools/memoryScore'

// Synthetic drawing: three kinds of regions (feature clusters), each with its own color.
const COLORS = [0xff0000, 0x00ff00, 0x0000ff]
const scene = (n: number, seed: number): Scene => {
  const rnd = makeRng(seed)
  const dim = 3
  const data = new Float32Array((n + 1) * dim)
  const colors: (number | null)[] = [null]
  for (let l = 1; l <= n; l++) {
    const k = l % 3
    const v = [0.05 * rnd(), 0.05 * rnd(), 0.05 * rnd()]
    v[k] += 1
    const norm = Math.hypot(...v)
    data.set(v.map((x) => x / norm), l * dim)
    colors.push(COLORS[k])
  }
  const has = new Uint8Array(n + 1).fill(1); has[0] = 0
  return { region: { data, has }, dim, count: n, colors, truth: Array.from({ length: n }, (_, i) => i + 1) }
}

it('memory beats a bad reference match, and the blend is never worse than the reference alone', () => {
  const s = scene(60, 1)
  const wrong = () => COLORS[0] // a reference match that always says red
  const splits = makeSplits(s, 0.3, 5, makeRng(7))
  const refOnly = evaluate('ref', s, splits, () => wrong)
  const mem = evaluate('memory', s, splits, (sp) => memoryPredictor(reviewMemory(s, () => null, sp.seeds.keys()), s, sp.test, 0.6))
  const blend = evaluate('blend', s, splits, (sp) => blendPredictor(reviewMemory(s, wrong, sp.seeds.keys()), s, sp.test, wrong))
  expect(mem.correct / mem.total).toBeGreaterThan(0.95)
  expect(blend.correct).toBeGreaterThanOrEqual(refOnly.correct)
  expect(blend.correct / blend.total).toBeGreaterThan(0.95)
})

it('memory built from another drawing works across drawings', () => {
  const a = scene(45, 2), b = scene(45, 3)
  const mem = memoryFromScenes([a])
  const row = evaluate('cross', b, [{ seeds: new Map(), test: b.truth }], (sp) => memoryPredictor(mem, b, sp.test, 0.6))
  expect(row.correct / row.total).toBeGreaterThan(0.95)
})

it('stripping sources keeps the memory usable', () => {
  const s = scene(30, 4)
  const mem = reviewMemory(s, () => COLORS[1], s.truth.slice(0, 15))
  expect(mem.sources!.length).toBe(mem.colors.length)
  expect(withoutSources(mem).sources).toBeUndefined()
  expect(memoryPredictor(withoutSources(mem), s, s.truth, 0.6)(1)).not.toBeUndefined()
})
