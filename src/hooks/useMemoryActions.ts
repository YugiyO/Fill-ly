import { useEffect, useState } from 'react'
import { downloadText } from '../core/download'
import { classifyFeedback, rememberRegions, Source } from '../core/memory'
import { mergeMemory, parseMemory, serializeMemory } from '../core/memoryFile'
import { clearMemory, loadMemory, saveMemory } from '../core/memoryStore'
import { nearestSwatchColor, type Swatch } from '../core/swatch'
import { coloredRegions } from '../core/regionPicks'
import type { ColorTable } from '../core/fillLayer'
import { errorText, FAILED, type SuggestInputs, type SuggestSession } from './useSuggestSession'
import { useMemoryRecall } from './useMemoryRecall'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * The per-user memory of colored regions (stored in this browser): remember, recall, learn from reviewed
 * suggestions, and move the memory between browsers.
 */
export function useMemoryActions(s: SuggestSession, inp: SuggestInputs) {
  const [memCount, setMemCount] = useState(0)
  const [autoRemember, setAutoRemember] = useState(true) // learn from corrections when suggestions are accepted
  const [blendMemory, setBlendMemory] = useState(true) // AI suggest also uses remembered colors
  const recall = useMemoryRecall()

  useEffect(() => { loadMemory().then((m) => setMemCount(m.colors.length), () => {}) }, [])

  /** Remembered colors come from other drawings: snap each to the palette of its region's reference (when it has one). */
  const snapToPalettes = async (found: ReadonlyMap<number, number>) => {
    const palettes = new Map<number, Swatch[]>()
    const out = new Map<number, number>()
    for (const [l, c] of found) {
      const id = s.refIdOf(l)
      if (!palettes.has(id)) palettes.set(id, (await inp.paletteOf(id)).swatches)
      out.set(l, nearestSwatchColor(c, palettes.get(id)!))
    }
    return out
  }

  /** Region id -> remembered color (snapped to its reference's palette) for targets that look like a remembered region. */
  const recallColors = async (rf: Parameters<typeof recall>[1], dim: number, count: number, targets: number[], minSim: number) => {
    s.setStatus('Recalling from memory...')
    const recalled = await recall(await loadMemory(), rf, dim, count, targets, minSim)
    return snapToPalettes(new Map([...recalled].map(([l, r]) => [l, r.color])))
  }

  // Remember the colors you gave, so later drawings can reuse them.
  const rememberColors = s.guarded(async () => {
    const d = s.drawing()
    if (!d) return
    const seeds = coloredRegions(inp.colors, inp.inactive, d.stats)
    if (seeds.size === 0) { s.setStatus(`${FAILED}: color a few regions first, then remember them.`); return }
    const { rf, dim } = await s.regionFeaturesOf(d)
    const { memory, added } = rememberRegions(await loadMemory(), rf, dim, seeds)
    await saveMemory(memory)
    setMemCount(memory.colors.length)
    s.setStatus(`Remembered ${plural(added, 'new region')} (${memory.colors.length} in memory).`)
  })

  // Uncolored regions get the colors of the most similar remembered regions.
  const suggestFromMemory = s.guarded(async (scope) => {
    const d = s.drawing()
    if (!d) return
    const { rf, dim } = await s.regionFeaturesOf(d)
    const targets = s.targetsOf(d, scope).filter((l) => inp.colors[l] == null)
    const found = await recallColors(rf, dim, d.count, targets, inp.minSim)
    s.showFound(coloredRegions(inp.colors, inp.inactive, d.stats), found, d.count, scope)
    s.setStatus(found.size === 0 ? 'No similar remembered regions. Try a lower similarity.' : '')
  })

  // When suggestions are accepted, learn from them: the colors you changed (corrections) and the ones you kept.
  const learnFromReview = async (colors: ColorTable, suggestions: ColorTable) => {
    const d = s.drawing()
    if (!autoRemember || !d) return
    const { corrected, accepted } = classifyFeedback(colors, suggestions, inp.inactive)
    if (corrected.size + accepted.size === 0) return
    try {
      const { rf, dim } = await s.regionFeaturesOf(d)
      let mem = await loadMemory()
      if (corrected.size) mem = rememberRegions(mem, rf, dim, corrected, Source.Corrected).memory
      if (accepted.size) mem = rememberRegions(mem, rf, dim, accepted, Source.Accepted).memory
      await saveMemory(mem)
      setMemCount(mem.colors.length)
      s.setStatus(`Learned from ${plural(corrected.size, 'correction')} and ${plural(accepted.size, 'accepted suggestion')}.`)
    } catch (e) { s.setStatus(errorText(e)) }
  }

  // Move the memory between browsers, or keep it as training data. Importing adds to what is already there.
  const exportMemory = async () => {
    const mem = await loadMemory()
    if (mem.colors.length === 0) { s.setStatus('Nothing in memory to export yet.'); return }
    downloadText(serializeMemory(mem), 'lineart-memory.json')
    s.setStatus(`Exported ${mem.colors.length} remembered regions.`)
  }
  const importMemory = async (file: File) => {
    try {
      const { memory, added } = mergeMemory(await loadMemory(), parseMemory(await file.text()))
      await saveMemory(memory)
      setMemCount(memory.colors.length)
      s.setStatus(`Imported ${plural(added, 'new example')} (${memory.colors.length} in memory).`)
    } catch (e) { s.setStatus(`Import failed: ${e instanceof Error ? e.message : String(e)}`) }
  }
  const forgetMemory = async () => {
    await clearMemory()
    setMemCount(0)
    s.setStatus('Memory cleared.')
  }

  return {
    memCount, autoRemember, setAutoRemember, blendMemory, setBlendMemory,
    recallColors, rememberColors, suggestFromMemory, learnFromReview, exportMemory, importMemory, forgetMemory,
  }
}
