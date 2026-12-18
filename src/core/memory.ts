/**
 * Per-user memory of colored regions (stored in the browser only, see memoryStore.ts).
 * Each example is a region's line-art feature vector plus the color the user gave it; later
 * drawings recall the colors of the most similar remembered regions.
 */
export interface MemoryExamples {
  dim: number
  vecs: Float32Array // n * dim, L2-normalized
  colors: Int32Array // n
  /** How each example came to be (Source). Missing in memory saved by older versions: all count as manual. */
  sources?: Uint8Array // n
}

/** Where a remembered color came from. Corrections are the strongest signal that a suggestion was wrong. */
export const Source = { Manual: 0, Accepted: 1, Corrected: 2 } as const
export type Source = (typeof Source)[keyof typeof Source]

/** Splits the user's review of suggestions into corrected (they chose another color) and accepted ones. */
export function classifyFeedback(
  colors: ReadonlyArray<number | null>,
  suggestions: ReadonlyArray<number | null>,
  inactive: ReadonlySet<number>,
): { corrected: Map<number, number>; accepted: Map<number, number> } {
  const corrected = new Map<number, number>()
  const accepted = new Map<number, number>()
  for (let l = 1; l < suggestions.length; l++) {
    const sug = suggestions[l]
    if (sug == null || inactive.has(l)) continue
    const mine = colors[l]
    if (mine != null && mine !== sug) corrected.set(l, mine)
    else accepted.set(l, sug)
  }
  return { corrected, accepted }
}

export const MEMORY_CAP = 3000
const DUPLICATE_SIM = 0.98

export const emptyMemory = (dim = 0): MemoryExamples => ({ dim, vecs: new Float32Array(0), colors: new Int32Array(0) })

const dot = (a: Float32Array, ao: number, b: Float32Array, bo: number, dim: number) => {
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0 // four sums: the loop is the hot spot of remembering and recalling
  let d = 0
  for (; d + 3 < dim; d += 4) {
    s0 += a[ao + d] * b[bo + d]
    s1 += a[ao + d + 1] * b[bo + d + 1]
    s2 += a[ao + d + 2] * b[bo + d + 2]
    s3 += a[ao + d + 3] * b[bo + d + 3]
  }
  for (; d < dim; d++) s0 += a[ao + d] * b[bo + d]
  return s0 + s1 + s2 + s3
}

/** How much one example's vote counts in recall: corrections are the strongest evidence, unreviewed accepts the weakest. */
export const SOURCE_WEIGHT: Readonly<Record<Source, number>> = { [Source.Manual]: 1, [Source.Accepted]: 0.7, [Source.Corrected]: 2 }

/** The sources of every example; memory saved before sources existed counts as all manual. */
export const sourcesOf = (mem: MemoryExamples): Uint8Array =>
  mem.sources?.length === mem.colors.length ? mem.sources : new Uint8Array(mem.colors.length)

/**
 * Add the colored regions as examples. Near-duplicates of the same color are skipped (but keep the stronger
 * source). A correction removes accepted-only examples that look the same but had another color: they were wrong.
 * Past the cap the weakest examples fall off first (accepted, then manual, then corrected), oldest first.
 */
export function rememberRegions(
  mem: MemoryExamples,
  region: { data: Float32Array; has: Uint8Array },
  dim: number,
  seeds: ReadonlyMap<number, number>, // region id -> color
  source: Source = Source.Manual,
): { memory: MemoryExamples; added: number } {
  const base = mem.dim === dim ? mem : emptyMemory(dim) // a different model invalidates old vectors
  const n0 = base.colors.length
  const baseSources = Uint8Array.from(sourcesOf(base)) // a copy: duplicates may be upgraded
  const alive = new Uint8Array(n0).fill(1)
  const vecs: Float32Array[] = []
  const colors: number[] = []
  for (const [id, c] of seeds) {
    if (!region.has[id]) continue
    const o = id * dim
    let dup = false
    for (let i = 0; i < n0; i++) {
      // Only the same color (duplicate) or, for a correction, an accepted example (contradiction) can matter.
      if (!alive[i] || (base.colors[i] !== c && !(source === Source.Corrected && baseSources[i] === Source.Accepted))) continue
      if (dot(region.data, o, base.vecs, i * dim, dim) < DUPLICATE_SIM) continue
      if (base.colors[i] === c) {
        dup = true
        if (SOURCE_WEIGHT[source] > SOURCE_WEIGHT[baseSources[i] as Source]) baseSources[i] = source
      } else if (source === Source.Corrected && baseSources[i] === Source.Accepted) alive[i] = 0
    }
    for (let i = 0; i < colors.length && !dup; i++)
      dup = colors[i] === c && dot(region.data, o, vecs[i], 0, dim) >= DUPLICATE_SIM
    if (dup) continue
    vecs.push(region.data.slice(o, o + dim))
    colors.push(c)
  }
  // Every surviving example in order: old ones, then new ones.
  const entries: { i: number; weight: number }[] = []
  for (let i = 0; i < n0; i++) if (alive[i]) entries.push({ i, weight: SOURCE_WEIGHT[baseSources[i] as Source] })
  for (let j = 0; j < colors.length; j++) entries.push({ i: n0 + j, weight: SOURCE_WEIGHT[source] })
  const kept = entries.length <= MEMORY_CAP ? entries : entries.slice().sort((a, b) => b.weight - a.weight || b.i - a.i).slice(0, MEMORY_CAP).sort((a, b) => a.i - b.i)
  const outVecs = new Float32Array(kept.length * dim)
  const outColors = new Int32Array(kept.length)
  const outSources = new Uint8Array(kept.length)
  kept.forEach(({ i }, k) => {
    const old = i < n0
    outColors[k] = old ? base.colors[i] : colors[i - n0]
    outSources[k] = old ? baseSources[i] : source
    outVecs.set(old ? base.vecs.subarray(i * dim, (i + 1) * dim) : vecs[i - n0], k * dim)
  })
  return { memory: { dim, vecs: outVecs, colors: outColors, sources: outSources }, added: colors.length }
}

/** Remembered examples at least this similar (cosine) beat a reference match when blending (see useColorSuggest). */
export const MEMORY_WIN_SIM = 0.85

/** For each target region, the color voted by its most similar remembered examples (cosine >= minSim). */
export function recallColors(
  ...args: Parameters<typeof recallDetailed>
): Map<number, number> {
  return new Map([...recallDetailed(...args)].map(([t, r]) => [t, r.color]))
}

/** Like recallColors, but also gives the similarity of the closest remembered example (how sure the recall is). */
export function recallDetailed(
  mem: MemoryExamples,
  region: { data: Float32Array; has: Uint8Array },
  dim: number,
  count: number,
  targets: Iterable<number>,
  minSim = 0.6,
  k = 5,
  temperature = 0.05,
): Map<number, { color: number; sim: number }> {
  const out = new Map<number, { color: number; sim: number }>()
  const n = mem.colors.length
  if (mem.dim !== dim || n === 0) return out
  const sims = new Float32Array(n)
  const sources = sourcesOf(mem)
  const kk = Math.min(k, n)
  const order = new Array<number>(kk) // indices of the kk most similar examples, best first
  for (const t of targets) {
    if (t < 1 || t > count || !region.has[t]) continue
    let found = 0
    for (let i = 0; i < n; i++) {
      const s = dot(region.data, t * dim, mem.vecs, i * dim, dim)
      sims[i] = s
      if (found === kk && s <= sims[order[kk - 1]]) continue
      let j = found < kk ? found++ : kk - 1 // insert into the sorted top list
      for (; j > 0 && sims[order[j - 1]] < s; j--) order[j] = order[j - 1]
      order[j] = i
    }
    const top = sims[order[0]]
    if (top < minSim) continue
    const votes = new Map<number, number>()
    for (let j = 0; j < kk; j++) {
      if (sims[order[j]] < minSim) break
      const c = mem.colors[order[j]]
      votes.set(c, (votes.get(c) ?? 0) + SOURCE_WEIGHT[sources[order[j]] as Source] * Math.exp((sims[order[j]] - top) / temperature))
    }
    let best = -1, bv = -Infinity
    for (const [c, v] of votes) if (v > bv) { bv = v; best = c }
    out.set(t, { color: best, sim: top })
  }
  return out
}
