import { describe, expect, it } from 'vitest'
import { binarize } from '../src/core/binarize'
import { closeGaps } from '../src/core/closeGaps'
import { labelRegions } from '../src/core/labelRegions'

/** Build a mask from ASCII rows: '#' = line, '.' = background. */
const parse = (rows: string[]) => ({
  mask: Uint8Array.from(rows.join('').split('').map((c) => (c === '#' ? 1 : 0))),
  w: rows[0].length,
  h: rows.length,
})

describe('binarize', () => {
  it('thresholds dark pixels and treats transparency as white', () => {
    const rgba = new Uint8ClampedArray([
      0, 0, 0, 255, // black opaque -> line
      255, 255, 255, 255, // white -> bg
      0, 0, 0, 0, // transparent -> bg
      200, 200, 200, 255, // light gray -> bg at 128
    ])
    expect(Array.from(binarize(rgba, 4, 1, 128))).toEqual([1, 0, 0, 0])
    expect(Array.from(binarize(rgba, 4, 1, 220))).toEqual([1, 0, 0, 1])
  })
})

describe('labelRegions', () => {
  it('labels two boxes separately and marks lines as 0', () => {
    const { mask, w, h } = parse([
      '#######',
      '#..#..#',
      '#..#..#',
      '#######',
    ])
    const { labels, count } = labelRegions(mask, w, h)
    expect(count).toBe(2)
    expect(labels[1 * w + 1]).not.toBe(labels[1 * w + 4])
    expect(labels[0]).toBe(0)
  })

  it('leaks through a gap, then closeGaps seals it', () => {
    // A room (cols 2-8) with a 1px gap in its right wall at row 5.
    const gap = parse([
      '###############',
      '#.............#',
      '#.............#',
      '#.............#',
      '#...#######...#',
      '#...#.....#...#',
      '#...#.....#...#',
      '#...#.......#.#'.replace('#.#', '...'),
      '#...#.....#...#',
      '#...#.....#...#',
      '#...#######...#',
      '#.............#',
      '#.............#',
      '#.............#',
      '###############',
    ])
    expect(labelRegions(gap.mask, gap.w, gap.h).count).toBe(1) // leaked: inner joins outer
    const closed = closeGaps(gap.mask, gap.w, gap.h, 1)
    expect(labelRegions(closed, gap.w, gap.h).count).toBe(2) // sealed
  })

  it('closeGaps with radius 0 is a copy', () => {
    const { mask, w, h } = parse(['#.#', '...'])
    const out = closeGaps(mask, w, h, 0)
    expect(out).toEqual(mask)
    expect(out).not.toBe(mask)
  })
})

import { drawStrokes } from '../src/core/strokes'
describe('drawStrokes', () => {
  it('a scribble across a gap closes a leaking room', () => {
    // 21x21 canvas, a box with walls at 3..17 and a 1px hole in the right wall at y=10.
    const rows = Array.from({ length: 21 }, (_, y) =>
      Array.from({ length: 21 }, (_, x) => {
        const onBox = x >= 3 && x <= 17 && y >= 3 && y <= 17 && (x === 3 || x === 17 || y === 3 || y === 17)
        return onBox && !(x === 17 && y === 10) ? '#' : '.'
      }).join(''),
    )
    const { mask, w, h } = parse(rows)
    expect(labelRegions(mask, w, h).count).toBe(1) // inside leaks to outside through the hole
    drawStrokes(mask, w, h, [{ r: 1, pts: [17, 8, 17, 12] }])
    expect(labelRegions(mask, w, h).count).toBe(2) // sealed: inside and outside are separate
  })
  it('a scribble splits a room in two', () => {
    const { mask, w, h } = parse(Array.from({ length: 9 }, () => '.........'))
    drawStrokes(mask, w, h, [{ r: 1, pts: [4, -2, 4, 11] }])
    expect(labelRegions(mask, w, h).count).toBe(2)
  })
})
