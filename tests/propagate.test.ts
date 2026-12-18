import { describe, expect, it } from 'vitest'
import { propagateColors } from '../src/core/propagate'

const feats = (vs: number[][]) => ({
  data: Float32Array.from([[0, 0], ...vs].flat()), // index 0 unused
  has: Uint8Array.from([0, ...vs.map(() => 1)]),
})

describe('propagateColors', () => {
  it('gives each region the color of its most similar colored region', () => {
    const r = feats([[1, 0], [0, 1], [0.95, 0.31], [0.1, 0.99]])
    const out = propagateColors(r, 2, 4, new Map([[1, 0xff0000], [2, 0x0000ff]]), [3, 4])
    expect(out.get(3)).toBe(0xff0000)
    expect(out.get(4)).toBe(0x0000ff)
  })
  it('uses every member of a color as an example', () => {
    const r = feats([[1, 0], [0, 1], [0.7, 0.7], [0.1, 0.99]])
    // red = regions 1 and 2 (e.g. a group); blue = none besides 4's neighbour
    const out = propagateColors(r, 2, 4, new Map([[1, 0xff0000], [2, 0xff0000]]), [3, 4])
    expect(out.get(3)).toBe(0xff0000)
    expect(out.get(4)).toBe(0xff0000)
  })
  it('leaves dissimilar regions empty and never recolors seeds', () => {
    const r = feats([[1, 0], [-1, 0]])
    const out = propagateColors(r, 2, 2, new Map([[1, 0xff0000]]), [1, 2])
    expect(out.size).toBe(0)
  })
})
