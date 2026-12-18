import { emptyMemory, MEMORY_WIN_SIM, recallColors, recallDetailed, rememberRegions, Source, type MemoryExamples } from '../src/core/memory'

/** One drawing to score on: region features (from the model) and the hand-made colors that count as the truth. */
export interface Scene {
  region: { data: Float32Array; has: Uint8Array }
  dim: number
  count: number
  colors: ReadonlyArray<number | null>
  /** Region ids that have a true color. */
  truth: number[]
}

export interface Row { name: string; correct: number; answered: number; total: number }
export type Predict = (region: number) => number | null | undefined
export interface Split { seeds: Map<number, number>; test: number[] }

export const makeRng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)

/** Random splits of the truth: a fraction goes to "what you already colored", the rest is predicted. */
export function makeSplits(scene: Scene, frac: number, reps: number, rnd: () => number): Split[] {
  const out: Split[] = []
  for (let r = 0; r < reps; r++) {
    const seeds = new Map<number, number>(), test: number[] = []
    for (const l of scene.truth) if (rnd() < frac) seeds.set(l, scene.colors[l]!); else test.push(l)
    if (seeds.size && test.length) out.push({ seeds, test })
  }
  return out
}

/** Score a predictor over splits: `build` makes it from the seeds of one split (e.g. a memory). */
export function evaluate(name: string, scene: Scene, splits: Split[], build: (s: Split) => Predict): Row {
  const row: Row = { name, correct: 0, answered: 0, total: 0 }
  for (const s of splits) {
    const predict = build(s)
    for (const l of s.test) {
      row.total++
      const p = predict(l)
      if (p == null) continue
      row.answered++
      if (p === scene.colors[l]) row.correct++
    }
  }
  return row
}

export const format = (r: Row) =>
  `${r.name.padEnd(46)} overall ${pct(r.correct, r.total)}  precision-on-answered ${pct(r.correct, r.answered)}  empty ${pct(r.total - r.answered, r.total, 0)}`
const pct = (a: number, b: number, d = 1) => (b === 0 ? '-' : (100 * a / b).toFixed(d) + '%')

const remember = (scene: Scene, seeds: ReadonlyMap<number, number>, source: Source, mem = emptyMemory()) =>
  rememberRegions(mem, scene.region, scene.dim, seeds, source).memory

/** Predict from memory only. `snap` maps a recalled color into this drawing's palette (identity within one drawing). */
export function memoryPredictor(mem: MemoryExamples, scene: Scene, targets: number[], minSim: number, snap: (c: number) => number = (c) => c): Predict {
  const found = recallColors(mem, scene.region, scene.dim, scene.count, targets, minSim)
  return (l) => { const c = found.get(l); return c == null ? null : snap(c) }
}

/** What AI suggest does with "use memory": memory wins at similarity >= winSim, else the reference match. */
export function blendPredictor(mem: MemoryExamples, scene: Scene, targets: number[], refMatch: Predict, winSim = MEMORY_WIN_SIM, snap: (c: number) => number = (c) => c): Predict {
  const found = recallDetailed(mem, scene.region, scene.dim, scene.count, targets, winSim)
  return (l) => { const r = found.get(l); return r ? snap(r.color) : refMatch(l) }
}

/**
 * Simulate reviewing AI suggestions on some regions: a right suggestion is "accepted", a wrong one is
 * "corrected" to the true color, and no suggestion means you colored it yourself.
 */
export function reviewMemory(scene: Scene, refMatch: Predict, reviewed: Iterable<number>): MemoryExamples {
  const corrected = new Map<number, number>(), accepted = new Map<number, number>(), manual = new Map<number, number>()
  for (const l of reviewed) {
    const truth = scene.colors[l]!, p = refMatch(l)
    if (p == null) manual.set(l, truth)
    else if (p === truth) accepted.set(l, truth)
    else corrected.set(l, truth)
  }
  let mem = emptyMemory()
  if (corrected.size) mem = remember(scene, corrected, Source.Corrected, mem)
  if (accepted.size) mem = remember(scene, accepted, Source.Accepted, mem)
  if (manual.size) mem = remember(scene, manual, Source.Manual, mem)
  return mem
}

/** The same memory with every source forgotten (all examples manual): the effect of the weights is the difference. */
export const withoutSources = (mem: MemoryExamples): MemoryExamples => ({ ...mem, sources: undefined })

/** Memory from other, finished drawings: all their colored regions, remembered as manual colors. */
export function memoryFromScenes(scenes: Scene[]): MemoryExamples {
  let mem = emptyMemory()
  for (const s of scenes) mem = remember(s, new Map(s.truth.map((l) => [l, s.colors[l]!])), Source.Manual, mem)
  return mem
}
