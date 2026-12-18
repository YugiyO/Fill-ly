import { regionBounds, type RegionBounds } from './regionBounds'

export interface RegionStats {
  count: number
  area: Float64Array // index = region id (0 unused)
  /** Centroid in pixels. */
  cx: Float64Array
  cy: Float64Array
  touchesBorder: Uint8Array
  /** A pixel guaranteed inside each region (nearest to its centroid), for labels. */
  labelX: Int32Array
  labelY: Int32Array
  width: number
  height: number
  /** Bounding box of every region. */
  bounds: RegionBounds
}

export function computeRegionStats(extended: Int32Array, width: number, height: number, count: number): RegionStats {
  const area = new Float64Array(count + 1)
  const cx = new Float64Array(count + 1)
  const cy = new Float64Array(count + 1)
  const touchesBorder = new Uint8Array(count + 1)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const l = extended[y * width + x]
      if (l === 0) continue
      area[l]++
      cx[l] += x
      cy[l] += y
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesBorder[l] = 1
    }
  }
  for (let l = 1; l <= count; l++) if (area[l] > 0) { cx[l] /= area[l]; cy[l] /= area[l] }
  const labelX = new Int32Array(count + 1)
  const labelY = new Int32Array(count + 1)
  const best = new Float64Array(count + 1).fill(Infinity)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const l = extended[y * width + x]
      if (l === 0) continue
      const d = (x - cx[l]) ** 2 + (y - cy[l]) ** 2
      if (d < best[l]) { best[l] = d; labelX[l] = x; labelY[l] = y }
    }
  }
  return { count, area, cx, cy, touchesBorder, labelX, labelY, width, height, bounds: regionBounds(extended, width, count) }
}

/**
 * Stats of the map after merges and deletes, from the stats of the original map: area, centroid and border contact
 * just add up, so only a merged region needs its label pixel found again (inside its members' boxes).
 * Same result as computeRegionStats(effective), without scanning every pixel.
 */
export function deriveStats(base: RegionStats, effective: Int32Array, remap: Int32Array): RegionStats {
  const bounds = base.bounds
  const { count, width, height } = base
  const area = new Float64Array(count + 1)
  const cx = new Float64Array(count + 1)
  const cy = new Float64Array(count + 1)
  const touchesBorder = new Uint8Array(count + 1)
  const labelX = new Int32Array(count + 1)
  const labelY = new Int32Array(count + 1)
  const changed = new Set<number>() // final ids made of more than their own region
  for (let m = 1; m <= count; m++) {
    const f = remap[m]
    if (f === 0 || base.area[m] === 0) continue
    area[f] += base.area[m]
    cx[f] += base.cx[m] * base.area[m]
    cy[f] += base.cy[m] * base.area[m]
    if (base.touchesBorder[m]) touchesBorder[f] = 1
    if (f !== m) { changed.add(f); continue }
    labelX[f] = base.labelX[m]
    labelY[f] = base.labelY[m]
  }
  for (let l = 1; l <= count; l++) if (area[l] > 0) { cx[l] /= area[l]; cy[l] /= area[l] }
  for (const f of changed) {
    // Search the members' boxes for the pixel nearest to the merged centroid.
    let x0 = width, y0 = height, x1 = -1, y1 = -1
    for (let m = 1; m <= count; m++) {
      if (remap[m] !== f || bounds.maxX[m] < 0) continue
      x0 = Math.min(x0, bounds.minX[m]); x1 = Math.max(x1, bounds.maxX[m])
      y0 = Math.min(y0, bounds.minY[m]); y1 = Math.max(y1, bounds.maxY[m])
    }
    let best = Infinity
    for (let y = y0; y <= y1; y++) {
      for (let x = x0, i = y * width + x0; x <= x1; x++, i++) {
        if (effective[i] !== f) continue
        const d = (x - cx[f]) ** 2 + (y - cy[f]) ** 2
        if (d < best) { best = d; labelX[f] = x; labelY[f] = y }
      }
    }
  }
  return { count, area, cx, cy, touchesBorder, labelX, labelY, width, height, bounds: mergedBounds(bounds, remap, count, width, height) }
}

/** Bounding boxes after merges and deletes: a merged region's box is the union of its members' boxes. */
function mergedBounds(b: RegionBounds, remap: Int32Array, count: number, width: number, height: number): RegionBounds {
  const minX = new Int32Array(count + 1).fill(width)
  const minY = new Int32Array(count + 1).fill(height)
  const maxX = new Int32Array(count + 1).fill(-1)
  const maxY = new Int32Array(count + 1).fill(-1)
  for (let m = 1; m <= count; m++) {
    const f = remap[m]
    if (f === 0 || b.maxX[m] < 0) continue
    if (b.minX[m] < minX[f]) minX[f] = b.minX[m]
    if (b.minY[m] < minY[f]) minY[f] = b.minY[m]
    if (b.maxX[m] > maxX[f]) maxX[f] = b.maxX[m]
    if (b.maxY[m] > maxY[f]) maxY[f] = b.maxY[m]
  }
  return { minX, minY, maxX, maxY }
}
