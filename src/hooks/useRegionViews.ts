import { useMemo } from 'react'
import type { Doc } from '../core/doc'
import * as ops from '../core/docOps'
import { computeRegionStats, deriveStats } from '../core/regionStats'
import type { RegionMap } from './useRegions'

/** Views derived from the region map and the document. */
export function useRegionViews(regions: RegionMap | null, lineArt: ImageData | null, doc: Pick<Doc, 'deleted' | 'merges'>) {
  const { deleted, merges } = doc
  /** Region map with merges applied and deleted regions removed. */
  const effective = useMemo(() => (regions ? ops.effectiveRegions(regions.extended, regions.count, { deleted, merges }) : null), [regions, deleted, merges])
  /** Ids that don't stand for a region of their own: deleted ones and merged-away ones. */
  const inactive = useMemo(() => ops.inactiveIds({ deleted, merges }), [deleted, merges])
  // The slow pass over every pixel runs once per region map; merges and deletes then only combine its numbers.
  const base = useMemo(
    () => (regions && lineArt ? computeRegionStats(regions.extended, lineArt.width, lineArt.height, regions.count) : null),
    [regions, lineArt],
  )
  const stats = useMemo(() => {
    if (!regions || !effective || !base) return null
    if (effective === regions.extended) return base
    return deriveStats(base, effective, ops.regionRemap(regions.count, { deleted, merges }))
  }, [regions, effective, base, deleted, merges])
  /** Area of every original region (before merging), so a merged region can list its parts with sizes. */
  const partArea = useMemo(() => {
    const a = new Float64Array((regions?.count ?? 0) + 1)
    if (regions) for (let i = 0; i < regions.extended.length; i++) a[regions.extended[i]]++
    return a
  }, [regions])
  return { effective, inactive, stats, partArea }
}
