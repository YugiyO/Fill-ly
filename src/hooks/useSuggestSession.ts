import { useState } from 'react'
import { letterbox, regionFeatures } from '../core/dense'
import type { ColorTable } from '../core/fillLayer'
import type { PaletteOptions } from '../core/extractPalette'
import type { Swatch } from '../core/swatch'
import { suggestionTargets } from '../core/regionPicks'
import type { RegionStats } from '../core/regionStats'
import { useDenseFeatures } from './useDenseFeatures'

export type Suggestion = (number | null)[]

/** Limit a job to these regions (the selection); undefined means every region. */
export type Scope = ReadonlySet<number> | undefined

export const FAILED = 'AI suggest failed'
export const errorText = (e: unknown) => `${FAILED}: ${e instanceof Error ? e.message : String(e)}`

export interface SuggestInputs {
  lineArt: ImageData | null
  /** Every reference image; a region takes its colors from `regionRefs[region]` (a reference id), else the first one. */
  references: { id: number; image: ImageData }[]
  regionRefs: Int32Array | null
  /** A reference's base colors and palette options (with its own palette edits applied). */
  paletteOf: (id: number) => Promise<{ swatches: Swatch[]; opts: PaletteOptions }>
  /** Region map with merges applied and deleted regions removed. */
  effective: Int32Array | null
  stats: RegionStats | null
  regionCount: number
  colors: ColorTable
  inactive: ReadonlySet<number>
  /** Minimum similarity (0..1) to copy a color from fills or memory. */
  minSim: number
  /** Show the suggestions as editable defaults. */
  applySuggestions: (sug: Suggestion, scope?: Scope) => void
}

/** The current drawing, ready for suggesting. */
export interface Drawing {
  lineArt: ImageData
  effective: Int32Array
  stats: RegionStats
  count: number
}

/**
 * What every suggestion job shares: status text and a busy flag, the DINOv3 features of the drawing,
 * and small helpers for the regions to suggest for and the reference each region uses.
 */
export function useSuggestSession(inp: SuggestInputs) {
  const [status, setStatus] = useState('') // progress / error text for the UI
  const [busy, setBusy] = useState(false) // a suggestion job is running
  const features = useDenseFeatures(setStatus)

  /** Everything the suggesters need about the current drawing, or null while nothing is loaded. */
  const drawing = (): Drawing | null => {
    const { lineArt, effective, stats, regionCount } = inp
    return lineArt && effective && stats && regionCount > 0 ? { lineArt, effective, stats, count: regionCount } : null
  }
  const regionFeaturesOf = async (d: Drawing) => {
    setStatus('Reading the line art...')
    const art = await features(d.lineArt)
    const { width, height } = d.lineArt
    const rf = regionFeatures(art.data, art.dim, d.effective, width, height, d.count, letterbox(width, height), d.stats.labelX, d.stats.labelY)
    return { rf, dim: art.dim }
  }
  const targetsOf = (d: Drawing, scope?: Scope) => suggestionTargets(d.stats, inp.inactive).filter((l) => !scope || scope.has(l))
  /** Show suggestions that keep your colors and add the found ones. */
  const showFound = (keep: Iterable<[number, number]>, found: Map<number, number>, count: number, scope?: Scope) => {
    const sug: Suggestion = new Array(count + 1).fill(null)
    for (const [l, c] of keep) sug[l] = c
    for (const [l, c] of found) sug[l] = c
    inp.applySuggestions(sug, scope)
  }
  /** Run a job with the busy flag on, and report a failure in the status text. */
  const guarded = (run: (scope?: Scope) => Promise<void>) => async (scope?: Scope) => {
    setBusy(true)
    try { await run(scope) } catch (e) { setStatus(errorText(e)) } finally { setBusy(false) }
  }
  /** The reference id a region uses: its folder's reference if that still exists, else the first one. */
  const refIdOf = (l: number) => {
    const id = inp.regionRefs?.[l] ?? 0
    return inp.references.some((r) => r.id === id) ? id : inp.references[0]?.id ?? 0
  }

  return { status, setStatus, busy, features, drawing, regionFeaturesOf, targetsOf, showFound, guarded, refIdOf }
}

export type SuggestSession = ReturnType<typeof useSuggestSession>
