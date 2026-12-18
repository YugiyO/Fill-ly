/** A scribble: round brush of radius `r` px along a polyline (flat [x0, y0, x1, y1, ...] in image px). */
export interface Stroke {
  r: number
  pts: number[]
}

function stamp(mask: Uint8Array, width: number, height: number, cx: number, cy: number, r: number): void {
  const r2 = r * r
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(height - 1, Math.ceil(cy + r))
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(width - 1, Math.ceil(cx + r))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) mask[y * width + x] = 1
    }
  }
}

/** Burn scribbles into the line mask (1 = line), so they close gaps like real lines. */
export function drawStrokes(mask: Uint8Array, width: number, height: number, strokes: readonly Stroke[]): void {
  for (const { r, pts } of strokes) {
    if (pts.length < 2) continue
    stamp(mask, width, height, pts[0], pts[1], r)
    for (let i = 2; i < pts.length; i += 2) {
      const ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1]
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(0.5, r / 2)))
      for (let s = 1; s <= steps; s++) stamp(mask, width, height, ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps, r)
    }
  }
}
