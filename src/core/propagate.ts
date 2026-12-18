/**
 * Suggest colors for unfilled regions from the regions the user already colored, using the
 * same line-art features (so no line-art-vs-reference gap). For every color the user has used,
 * a target's score is its best cosine similarity to any region of that color; groups and
 * repeated colors therefore give several examples of one color. The best color wins when its
 * score reaches `minSim`.
 */
export function propagateColors(
  region: { data: Float32Array; has: Uint8Array },
  dim: number,
  count: number,
  seeds: ReadonlyMap<number, number>, // region id -> color the user gave it
  targets: Iterable<number>,
  minSim = 0.5,
): Map<number, number> {
  const out = new Map<number, number>()
  const byColor = new Map<number, number[]>()
  for (const [id, c] of seeds) {
    if (id < 1 || id > count || !region.has[id]) continue
    const list = byColor.get(c)
    if (list) list.push(id)
    else byColor.set(c, [id])
  }
  if (byColor.size === 0) return out
  for (const t of targets) {
    if (t < 1 || t > count || !region.has[t] || seeds.has(t)) continue
    const o = t * dim
    let bestColor = -1, bestSim = -Infinity
    for (const [color, ids] of byColor) {
      let sim = -Infinity
      for (const s of ids) {
        const q = s * dim
        let dot = 0
        for (let d = 0; d < dim; d++) dot += region.data[o + d] * region.data[q + d]
        if (dot > sim) sim = dot
      }
      if (sim > bestSim) { bestSim = sim; bestColor = color }
    }
    if (bestSim >= minSim) out.set(t, bestColor)
  }
  return out
}
