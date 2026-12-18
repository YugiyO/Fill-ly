import { expect, it } from 'vitest'
import { nearestSwatchColor } from '../src/core/swatch'
import { recallDetailed, classifyFeedback, emptyMemory, MEMORY_CAP, recallColors, rememberRegions, Source, SOURCE_WEIGHT } from '../src/core/memory'

const unit = (v: number[]) => { const n = Math.hypot(...v); return v.map((x) => x / n) }
const feats = (rows: number[][]) => {
  const dim = rows[0].length
  const data = new Float32Array((rows.length + 1) * dim)
  rows.forEach((r, i) => data.set(unit(r), (i + 1) * dim))
  const has = new Uint8Array(rows.length + 1).fill(1); has[0] = 0
  return { region: { data, has }, dim }
}

it('recalls the color of the most similar remembered region', () => {
  const a = feats([[1, 0, 0], [0, 1, 0]])
  const { memory, added } = rememberRegions(emptyMemory(), a.region, 3, new Map([[1, 111], [2, 222]]))
  expect(added).toBe(2)
  const b = feats([[0.9, 0.1, 0], [0.1, 0.9, 0], [0, 0, 1]])
  const out = recallColors(memory, b.region, 3, 3, [1, 2, 3], 0.6)
  expect(out.get(1)).toBe(111)
  expect(out.get(2)).toBe(222)
  expect(out.has(3)).toBe(false) // nothing similar enough
})

it('skips near-duplicates and ignores memory from another feature size', () => {
  const a = feats([[1, 0, 0]])
  const m1 = rememberRegions(emptyMemory(), a.region, 3, new Map([[1, 5]])).memory
  expect(rememberRegions(m1, a.region, 3, new Map([[1, 5]])).added).toBe(0)
  expect(rememberRegions(m1, a.region, 3, new Map([[1, 6]])).added).toBe(1) // same look, other color is kept
  expect(recallColors(m1, feats([[1, 0]]).region, 2, 1, [1]).size).toBe(0)
})

it('caps the memory, dropping the oldest', () => {
  let mem = emptyMemory()
  const rows = Array.from({ length: MEMORY_CAP + 5 }, (_, i) => [Math.cos(i), Math.sin(i), i % 7])
  const f = feats(rows)
  mem = rememberRegions(mem, f.region, 3, new Map(rows.map((_, i) => [i + 1, i]))).memory
  expect(mem.colors.length).toBeLessThanOrEqual(MEMORY_CAP)
})

it('tracks where examples came from and tolerates old memory without sources', () => {
  const a = feats([[1, 0, 0], [0, 1, 0]])
  const old = { dim: 3, vecs: new Float32Array(3), colors: new Int32Array([9]) } // saved before sources existed
  const m = rememberRegions(old, a.region, 3, new Map([[1, 5]]), Source.Corrected).memory
  expect([...m.sources!]).toEqual([Source.Manual, Source.Corrected])
})

it('splits a review into corrected and accepted suggestions', () => {
  const colors = [null, 10, null, 30, null]
  const sug = [null, 11, 20, 30, null]
  const { corrected, accepted } = classifyFeedback(colors, sug, new Set())
  expect([...corrected]).toEqual([[1, 10]])
  expect([...accepted]).toEqual([[2, 20], [3, 30]])
  expect(classifyFeedback(colors, sug, new Set([1, 2])).accepted.size).toBe(1)
})

it('snaps a remembered color to the nearest swatch of the reference palette', () => {
  const sw = [{ color: 0xff0000, share: 0.5 }, { color: 0x0000ff, share: 0.5 }]
  expect(nearestSwatchColor(0xe02020, sw)).toBe(0xff0000)
  expect(nearestSwatchColor(0x2020d0, sw)).toBe(0x0000ff)
  expect(nearestSwatchColor(0x123456, [])).toBe(0x123456)
})

it('a correction outvotes several plain examples of the same look', () => {
  const f = feats([[1, 0, 0]])
  const g = feats([[1, 0.01, 0], [1, -0.01, 0], [1, 0, 0.01]])
  let m = rememberRegions(emptyMemory(), g.region, 3, new Map([[1, 100], [2, 100], [3, 200]]))
  // different colors that look the same: both kept, the majority (100) wins
  expect(recallColors(m.memory, f.region, 3, 1, [1], 0.6, 5).get(1)).toBe(100)
  const fixed = rememberRegions(m.memory, g.region, 3, new Map([[3, 200]]), Source.Corrected).memory
  expect(SOURCE_WEIGHT[Source.Corrected]).toBeGreaterThan(2 * SOURCE_WEIGHT[Source.Manual] - 1)
  expect(recallColors(fixed, f.region, 3, 1, [1], 0.6, 5).get(1)).toBe(200)
})

it('upgrades a duplicate to the stronger source, and corrections remove contradicted accepts', () => {
  const f = feats([[1, 0, 0]])
  let m = rememberRegions(emptyMemory(), f.region, 3, new Map([[1, 5]]), Source.Accepted).memory
  m = rememberRegions(m, f.region, 3, new Map([[1, 5]]), Source.Corrected).memory
  expect([...m.sources!]).toEqual([Source.Corrected])
  let a = rememberRegions(emptyMemory(), f.region, 3, new Map([[1, 5]]), Source.Accepted).memory
  a = rememberRegions(a, f.region, 3, new Map([[1, 6]]), Source.Corrected).memory
  expect([...a.colors]).toEqual([6]) // the accepted 5 was wrong for this look
})

it('evicts accepted examples before corrected ones at the cap', () => {
  const rows = Array.from({ length: MEMORY_CAP }, (_, i) => [Math.cos(i), Math.sin(i), i % 7, 0])
  const f = feats(rows)
  let m = rememberRegions(emptyMemory(), f.region, 4, new Map(rows.map((_, i) => [i + 1, i])), Source.Accepted).memory
  const g = feats([[0, 0, 0, 1], [0, 0, 0, -1]])
  m = rememberRegions(m, g.region, 4, new Map([[1, 90001], [2, 90002]]), Source.Corrected).memory
  expect(m.colors.length).toBe(MEMORY_CAP)
  expect(m.colors).toContain(90001)
  expect(m.colors).toContain(90002)
  expect(m.colors).not.toContain(0) // the oldest accepted one went
})

it('reports how similar the closest remembered example is', () => {
  const { memory } = rememberRegions(emptyMemory(), feats([[1, 0, 0]]).region, 3, new Map([[1, 7]]))
  const r = recallDetailed(memory, feats([[1, 0.05, 0]]).region, 3, 1, [1]).get(1)!
  expect(r.color).toBe(7)
  expect(r.sim).toBeGreaterThan(0.99)
})

it('recall by top-k selection matches a plain full sort', () => {
  let seed = 5
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) - 0.5
  const rows = Array.from({ length: 200 }, () => [r(), r(), r(), r(), r(), r(), r()])
  const f = feats(rows)
  const mem = rememberRegions(emptyMemory(), f.region, 7, new Map(rows.map((_, i) => [i + 1, i % 4])), Source.Manual).memory
  const q = feats(Array.from({ length: 30 }, () => [r(), r(), r(), r(), r(), r(), r()]))
  const got = recallColors(mem, q.region, 7, 30, Array.from({ length: 30 }, (_, i) => i + 1), -1, 5, 0.3)
  for (const [t, color] of got) {
    const sims = [...mem.colors].map((c, i) => ({ c, s: q.region.data.slice(t * 7, t * 7 + 7).reduce((a, v, d) => a + v * mem.vecs[i * 7 + d], 0) }))
    sims.sort((a, b) => b.s - a.s)
    const votes = new Map<number, number>()
    for (const x of sims.slice(0, 5)) votes.set(x.c, (votes.get(x.c) ?? 0) + Math.exp((x.s - sims[0].s) / 0.3))
    expect(color).toBe([...votes].sort((a, b) => b[1] - a[1])[0][0])
  }
  expect(got.size).toBe(30)
})
