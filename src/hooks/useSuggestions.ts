import { useMemo, useState } from 'react'
import { autoGroupByColor } from '../core/autoGroup'
import * as ops from '../core/docOps'
import type { ColorTable } from '../core/fillLayer'
import { regionReferences } from '../core/references'
import type { RegionStats } from '../core/regionStats'
import type { DocumentState } from './useDocument'
import { useColorSuggest, type Suggestion } from './useColorSuggest'
import type { RegionMap } from './useRegions'
import type { useReferences } from './useReferences'

interface Inputs {
  document: DocumentState
  lineArt: ImageData | null
  regions: RegionMap | null
  effective: Int32Array | null
  stats: RegionStats | null
  inactive: ReadonlySet<number>
  autoGroup: boolean
  refs: ReturnType<typeof useReferences>
}

/**
 * Suggested colors, shown as editable defaults under the user's own colors (a manual color always wins).
 * Grouped regions share one color, and with auto-group the regions that got the same color group up.
 */
export function useSuggestions({ document, lineArt, regions, effective, stats, inactive, autoGroup, refs }: Inputs) {
  const { doc, commit } = document
  const { colors, groups, folders } = doc
  const [suggestions, setSuggestions] = useState<ColorTable>([])
  const [suggestBase, setSuggestBase] = useState<number[][] | null>(null) // groups before suggesting, for Reset
  const [minSim, setMinSim] = useState(50) // % similarity needed to copy a color from your fills or memory

  const applySuggestions = (sug: Suggestion, scope?: ReadonlySet<number>) => {
    if (!stats) return
    // A selection-only run keeps the suggestions already shown for regions outside the selection.
    if (scope) for (let i = 1; i < sug.length; i++) if (!scope.has(i) && sug[i] == null) sug[i] = suggestions[i] ?? null
    const base = suggestBase ?? groups // groups as they were before any suggestion
    // A group gets one color: that of its largest member.
    for (const g of base) {
      const big = g.reduce((a, b) => (stats.area[b] > stats.area[a] ? b : a))
      for (const m of g) sug[m] = sug[big]
    }
    setSuggestions(sug)
    if (autoGroup) {
      // Group regions by the colors they were just given (shown as suggestions).
      const shownNow = ops.maskIds(colors.map((c, i) => c ?? sug[i] ?? null), inactive)
      commit({ ...doc, groups: autoGroupByColor(base, shownNow, undefined, ops.folderPart(doc.folders)) })
      setSuggestBase(base)
    }
  }

  const regionRefs = useMemo(
    () => (regions && refs.list.length > 0 ? regionReferences(folders, regions.count, refs.list[0].id) : null),
    [folders, regions, refs.list],
  )
  /** Regions in a folder that has its own reference. */
  const assignedIds = useMemo(() => new Set(folders.filter((f) => f.reference != null).flatMap((f) => f.ids)), [folders])
  const suggest = useColorSuggest({
    lineArt, references: refs.list, regionRefs, paletteOf: refs.paletteOf, effective, stats, regionCount: regions?.count ?? 0, colors, inactive,
    minSim: minSim / 100, applySuggestions,
  })

  return {
    suggestions, suggest, assignedIds, minSim, setMinSim,
    hasSuggestions: suggestions.some((c) => c != null),
    /** Throw the suggestions away and take back the groups they created. */
    reset: () => {
      setSuggestions([])
      if (suggestBase) commit({ ...doc, groups: suggestBase })
      setSuggestBase(null)
    },
    /** Make the suggestions real colors. */
    accept: () => {
      const next = colors.map((c, i) => c ?? suggestions[i] ?? null)
      void suggest.learnFromReview(colors, suggestions)
      commit({ ...doc, colors: next, groups: autoGroup ? autoGroupByColor(groups, ops.maskIds(next, inactive), undefined, ops.folderPart(doc.folders)) : groups })
      setSuggestions([])
      setSuggestBase(null) // groups are kept
    },
    /** The region ids changed; suggest again. */
    clear: () => { setSuggestions([]); setSuggestBase(null) },
  }
}

export type Suggestions = ReturnType<typeof useSuggestions>
