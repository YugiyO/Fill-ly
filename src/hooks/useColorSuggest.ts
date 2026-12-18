import { matchRegions, patchSwatchHistograms } from '../core/dense'
import { MEMORY_WIN_SIM } from '../core/memory'
import { colorToLab } from '../core/lab'
import { propagateColors } from '../core/propagate'
import { coloredRegions } from '../core/regionPicks'
import { toSquare } from '../core/squareImage'
import { useMemoryActions } from './useMemoryActions'
import { FAILED, useSuggestSession, type SuggestInputs, type Suggestion } from './useSuggestSession'

export type { Suggestion }

/**
 * The ways to suggest colors: reference matching ("AI suggest"), your own fills, and the browser memory
 * (see useMemoryActions). `status` is progress / error text for the UI.
 */
export function useColorSuggest(inp: SuggestInputs) {
  const s = useSuggestSession(inp)
  const memory = useMemoryActions(s, inp)

  // Match each region to similar-looking parts of its reference (a folder can use its own reference).
  const aiSuggest = s.guarded(async (scope) => {
    const d = s.drawing()
    if (!d || inp.references.length === 0) return
    const { rf, dim } = await s.regionFeaturesOf(d)
    const byRef = new Map<number, number[]>()
    for (const l of s.targetsOf(d, scope)) {
      const id = s.refIdOf(l)
      byRef.set(id, [...(byRef.get(id) ?? []), l])
    }
    const sug: Suggestion = new Array(d.count + 1).fill(null)
    let missing = 0
    for (const [id, regions] of byRef) {
      const ref = inp.references.find((r) => r.id === id)!
      const { swatches, opts } = await inp.paletteOf(id)
      if (swatches.length === 0) { missing++; continue }
      s.setStatus('Reading the reference...')
      const refFeatures = await s.features(ref.image)
      s.setStatus('Matching regions...')
      const { hist, valid } = patchSwatchHistograms(toSquare(ref.image, 'transparent').data, swatches.map((sw) => colorToLab(sw.color)), opts.ignoreWhite)
      const best = matchRegions(rf, refFeatures.data, hist, valid, dim, swatches.length, d.count)
      for (const l of regions) if (best[l] >= 0) sug[l] = swatches[best[l]].color
    }
    // Blend in memory: where a remembered region looks (nearly) the same, what you colored it before beats the reference match.
    let fromMemory = 0
    if (memory.blendMemory) {
      const recalled = await memory.recallColors(rf, dim, d.count, s.targetsOf(d, scope), Math.max(inp.minSim, MEMORY_WIN_SIM))
      for (const [l, c] of recalled) { sug[l] = c; fromMemory++ }
    }
    inp.applySuggestions(sug, scope)
    if (fromMemory > 0) s.setStatus(`${fromMemory} region${fromMemory === 1 ? '' : 's'} colored from your memory, the rest from the reference.`)
    else s.setStatus(missing > 0 ? `${missing} reference${missing === 1 ? ' has' : 's have'} no base colors, so its folders got no suggestions.` : '')
  })

  // Similar-looking uncolored regions get the colors you already filled.
  const suggestFromFills = s.guarded(async (scope) => {
    const d = s.drawing()
    if (!d) return
    const seeds = coloredRegions(inp.colors, inp.inactive, d.stats)
    if (seeds.size === 0) { s.setStatus(`${FAILED}: color a few regions first, then try again.`); return }
    const { rf, dim } = await s.regionFeaturesOf(d)
    const found = propagateColors(rf, dim, d.count, seeds, s.targetsOf(d, scope), inp.minSim)
    s.showFound(seeds, found, d.count, scope)
    s.setStatus(found.size === 0 ? 'No similar regions found. Try a lower similarity.' : '')
  })

  return { status: s.status, busy: s.busy, ...memory, aiSuggest, suggestFromFills }
}
