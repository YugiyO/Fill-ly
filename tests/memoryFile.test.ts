import { expect, it } from 'vitest'
import { emptyMemory, recallColors, rememberRegions, Source } from '../src/core/memory'
import { mergeMemory, parseMemory, serializeMemory } from '../src/core/memoryFile'

const unit = (v: number[]) => { const n = Math.hypot(...v); return v.map((x) => x / n) }
const feats = (rows: number[][]) => {
  const dim = rows[0].length
  const data = new Float32Array((rows.length + 1) * dim)
  rows.forEach((r, i) => data.set(unit(r), (i + 1) * dim))
  const has = new Uint8Array(rows.length + 1).fill(1); has[0] = 0
  return { region: { data, has }, dim }
}
const mem = (rows: number[][], colors: number[], source: Source) => {
  const f = feats(rows)
  return rememberRegions(emptyMemory(), f.region, f.dim, new Map(colors.map((c, i) => [i + 1, c])), source).memory
}

it('round-trips a memory through a file', () => {
  const m = mem([[1, 0, 0], [0, 1, 0]], [10, 20], Source.Corrected)
  const back = parseMemory(serializeMemory(m))
  expect(back.dim).toBe(3)
  expect([...back.colors]).toEqual([10, 20])
  expect([...back.sources!]).toEqual([Source.Corrected, Source.Corrected])
  expect(recallColors(back, feats([[1, 0.1, 0]]).region, 3, 1, [1]).get(1)).toBe(10)
})

it('rejects other files with a readable message', () => {
  expect(() => parseMemory('nope')).toThrow(/not valid JSON/)
  expect(() => parseMemory('{"app":"x"}')).toThrow(/not a Lineart Colorizer memory/)
  const ok = JSON.parse(serializeMemory(mem([[1, 0, 0]], [1], Source.Manual)))
  expect(() => parseMemory(JSON.stringify({ ...ok, colors: [1, 2] }))).toThrow(/incomplete/)
  expect(() => parseMemory(JSON.stringify({ ...ok, vecs: 'AAAA' }))).toThrow(/damaged/)
})

it('merging adds new examples, skips duplicates and keeps sources', () => {
  const mine = mem([[1, 0, 0]], [10], Source.Manual)
  const theirs = mem([[1, 0, 0], [0, 1, 0]], [10, 20], Source.Corrected)
  const { memory, added } = mergeMemory(mine, theirs)
  expect(added).toBe(1) // the first is a duplicate of the same color
  expect([...memory.colors].sort()).toEqual([10, 20])
  expect(memory.sources![memory.colors.indexOf(10)]).toBe(Source.Corrected) // upgraded
  expect(mergeMemory(emptyMemory(), theirs).added).toBe(2)
})

it('refuses to mix memories from different models', () => {
  expect(() => mergeMemory(mem([[1, 0, 0]], [1], Source.Manual), mem([[1, 0]], [1], Source.Manual))).toThrow(/different model/)
})
