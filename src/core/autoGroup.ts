import type { ColorTable } from './fillLayer'

/**
 * Put regions that share a color into one group. Existing groups that touch such a
 * set are merged into it. `only` limits this to the given colors (so regions the user
 * dragged out of a group stay out until their color is applied again). `part` names the
 * partition (e.g. the folder) of a region: regions of one color are only grouped within one partition,
 * so the same color in two characters makes two groups.
 */
export function autoGroupByColor(groups: number[][], colors: ColorTable, only?: ReadonlySet<number>, part?: (id: number) => number): number[][] {
  const byColor = new Map<string, number[]>()
  colors.forEach((c, id) => {
    if (id === 0 || c == null || (only && !only.has(c))) return
    const key = c + ':' + (part ? part(id) : 0)
    const list = byColor.get(key)
    if (list) list.push(id)
    else byColor.set(key, [id])
  })
  let result = groups.map((g) => [...g])
  for (const ids of byColor.values()) {
    if (ids.length < 2) continue
    const touched = result.filter((g) => g.some((m) => ids.includes(m)))
    const merged = [...new Set([...ids, ...touched.flat()])].sort((a, b) => a - b)
    result = [...result.filter((g) => !touched.includes(g)), merged]
  }
  return result
}
