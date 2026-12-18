import type { PaletteOptions } from './extractPalette'
import { colorToLab, type Lab } from './lab'
import type { Swatch } from './swatch'

export type Category = 'base' | 'light' | 'shadow' | 'line'

/** What Save project keeps of a palette (the extracted swatches are recomputed from the reference). */
export interface PaletteState {
  opts: PaletteOptions
  removed: number[]
  moved: [number, Category][]
  custom: number[]
}

/**
 * The palette sections as shown: extracted swatches plus the user's own colors, sorted into sections
 * first and only then stripped of deleted swatches, so deleting one never moves the others.
 */
export function paletteGroups(
  swatches: Swatch[],
  lineColors: Swatch[],
  edits: { custom: readonly number[]; removed: ReadonlySet<number>; moved: ReadonlyMap<number, Category> },
): { all: Swatch[]; groups: Record<Category, Swatch[]> } {
  const have = new Set(swatches.map((s) => s.color))
  const all = [...swatches, ...edits.custom.filter((c) => !have.has(c)).map((color): Swatch => ({ color, share: 0 }))]
  const sorted = groupSwatches(all, lineColors, edits.moved)
  const keep = (list: Swatch[]) => list.filter((s) => !edits.removed.has(s.color))
  return { all, groups: { base: keep(sorted.base), light: keep(sorted.light), shadow: keep(sorted.shadow), line: keep(sorted.line) } }
}

/** Palette sections as shown to the user: automatic split, then the user's drag overrides. */
export function groupSwatches(
  swatches: Swatch[],
  lineColors: Swatch[],
  moved: ReadonlyMap<number, Category>,
): Record<Category, Swatch[]> {
  const auto = categorizeSwatches(swatches)
  const out: Record<Category, Swatch[]> = { base: [], light: [], shadow: [], line: [] }
  const all: [Swatch, Category][] = [
    ...auto.base.map((s): [Swatch, Category] => [s, 'base']),
    ...auto.light.map((s): [Swatch, Category] => [s, 'light']),
    ...auto.shadow.map((s): [Swatch, Category] => [s, 'shadow']),
    ...lineColors.map((s): [Swatch, Category] => [s, 'line']),
  ]
  for (const [s, cat] of all) out[moved.get(s.color) ?? cat].push(s)
  return out
}

export interface Categorized { base: Swatch[]; light: Swatch[]; shadow: Swatch[] }

/**
 * Split swatches into base / light / shadow. Swatches are grouped into hue families
 * (close in Lab a/b; neutrals share one family). Per family, the most common swatch is
 * the base; lighter ones are "light", darker ones "shadow" (within +-5 L counts as base).
 */
export function categorizeSwatches(swatches: Swatch[]): Categorized {
  const labOf = (s: Swatch) => colorToLab(s.color)
  const isNeutral = (l: Lab) => Math.hypot(l[1], l[2]) < 10
  const families: { base: Swatch; lab: Lab; members: { s: Swatch; lab: Lab }[] }[] = []
  for (const s of [...swatches].sort((a, b) => b.share - a.share)) {
    const lab = labOf(s)
    const fam = families.find((f) =>
      isNeutral(f.lab) && isNeutral(lab) ? true
        : !isNeutral(f.lab) && !isNeutral(lab) && Math.hypot(f.lab[1] - lab[1], f.lab[2] - lab[2]) < 30)
    if (fam) fam.members.push({ s, lab })
    else families.push({ base: s, lab, members: [{ s, lab }] })
  }
  const out: Categorized = { base: [], light: [], shadow: [] }
  for (const f of families) {
    for (const { s, lab } of f.members) {
      if (lab[0] > f.lab[0] + 5) out.light.push(s)
      else if (lab[0] < f.lab[0] - 5) out.shadow.push(s)
      else out.base.push(s)
    }
  }
  return out
}
