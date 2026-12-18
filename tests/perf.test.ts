import { expect, it } from 'vitest'
import { computeRegions } from '../src/core/computeRegions'

it('processes a 3000x3000 grid drawing in reasonable time', () => {
  const n = 3000
  const rgba = new Uint8ClampedArray(n * n * 4).fill(255)
  // grid of 1px-wide... 3px lines every 100px => 30x30 cells
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (x % 100 < 3 || y % 100 < 3) {
        const p = (y * n + x) * 4
        rgba[p] = rgba[p + 1] = rgba[p + 2] = 0
      }
  const t = performance.now()
  const { count } = computeRegions(rgba, n, n, 128, 2, 3)
  const ms = performance.now() - t
  console.log(`3000x3000 pipeline: ${ms.toFixed(0)} ms, ${count} regions`)
  expect(count).toBe(900 + 0) // 30x30 cells; border row/col lines at 0 enclose none extra
}, 60000)
