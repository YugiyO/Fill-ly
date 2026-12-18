/** Bounding box of every region id (inclusive pixel coordinates). An id with no pixels has minX > maxX. */
export interface RegionBounds {
  minX: Int32Array
  minY: Int32Array
  maxX: Int32Array
  maxY: Int32Array
}

export function regionBounds(map: Int32Array, width: number, count: number): RegionBounds {
  const minX = new Int32Array(count + 1).fill(width)
  const height = width > 0 ? Math.floor(map.length / width) : 0
  const minY = new Int32Array(count + 1).fill(height)
  const maxX = new Int32Array(count + 1).fill(-1)
  const maxY = new Int32Array(count + 1).fill(-1)
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const l = map[i]
      if (l <= 0 || l > count) continue
      if (x < minX[l]) minX[l] = x
      if (x > maxX[l]) maxX[l] = x
      if (y < minY[l]) minY[l] = y
      if (y > maxY[l]) maxY[l] = y
    }
  }
  return { minX, minY, maxX, maxY }
}

export interface Rect { x0: number; y0: number; x1: number; y1: number } // x1, y1 exclusive

/**
 * The area to redraw when these regions changed: one rectangle per region, grown by `margin` px
 * (an outline depends on the neighbors), or the whole image when the rectangles would cover most of it anyway.
 */
export function dirtyRects(ids: Iterable<number>, b: RegionBounds, width: number, height: number, margin: number): Rect[] {
  const rects: Rect[] = []
  let total = 0
  for (const id of ids) {
    if (id < 0 || id >= b.minX.length || b.maxX[id] < b.minX[id]) continue
    const r = {
      x0: Math.max(0, b.minX[id] - margin), y0: Math.max(0, b.minY[id] - margin),
      x1: Math.min(width, b.maxX[id] + 1 + margin), y1: Math.min(height, b.maxY[id] + 1 + margin),
    }
    total += (r.x1 - r.x0) * (r.y1 - r.y0)
    rects.push(r)
  }
  return total * 2 > width * height ? [{ x0: 0, y0: 0, x1: width, y1: height }] : rects
}
