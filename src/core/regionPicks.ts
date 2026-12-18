import type { ColorTable } from './fillLayer'
import type { RegionStats } from './regionStats'

/** The outer background: the largest region touching the border. It stays empty. 0 when there is none. */
export function findBackground(stats: RegionStats): number {
  let bg = 0
  for (let l = 1; l <= stats.count; l++) if (stats.touchesBorder[l] && (bg === 0 || stats.area[l] > stats.area[bg])) bg = l
  return bg
}

/** Regions the user colored (not deleted / merged away, not empty): id -> color. */
export function coloredRegions(colors: ColorTable, inactive: ReadonlySet<number>, stats: RegionStats): Map<number, number> {
  const seeds = new Map<number, number>()
  for (let l = 1; l <= stats.count; l++) {
    const c = colors[l]
    if (c != null && !inactive.has(l) && stats.area[l] > 0) seeds.set(l, c)
  }
  return seeds
}

/** Regions worth suggesting for: not empty, not the background, not deleted / merged away. */
export function suggestionTargets(stats: RegionStats, inactive: ReadonlySet<number>): number[] {
  const bg = findBackground(stats)
  const out: number[] = []
  for (let l = 1; l <= stats.count; l++) if (l !== bg && stats.area[l] > 0 && !inactive.has(l)) out.push(l)
  return out
}
