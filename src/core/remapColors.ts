import type { ColorTable } from './fillLayer'

/**
 * After the region map is recomputed (threshold / gap change), keep the user's
 * colors: each new region takes the color of the old region it overlaps most.
 */
export function remapColors(
  oldExt: Int32Array,
  oldColors: ColorTable,
  newExt: Int32Array,
  newCount: number,
): (number | null)[] {
  const overlap = new Map<number, number>() // key = newId * stride + oldId
  const stride = oldColors.length
  let lastN = -1, lastO = -1, run = 0
  const flush = () => {
    if (run > 0 && lastN > 0 && lastO > 0) {
      const k = lastN * stride + lastO
      overlap.set(k, (overlap.get(k) ?? 0) + run)
    }
    run = 0
  }
  for (let i = 0; i < newExt.length; i++) {
    const n = newExt[i], o = oldExt[i]
    if (n === lastN && o === lastO) { run++; continue }
    flush()
    lastN = n; lastO = o; run = 1
  }
  flush()

  const best = new Int32Array(newCount + 1)
  const bestCount = new Float64Array(newCount + 1)
  for (const [k, c] of overlap) {
    const n = Math.floor(k / stride)
    if (c > bestCount[n]) { bestCount[n] = c; best[n] = k - n * stride }
  }
  const out: (number | null)[] = new Array(newCount + 1).fill(null)
  for (let n = 1; n <= newCount; n++) out[n] = best[n] > 0 ? (oldColors[best[n]] ?? null) : null
  return out
}
