import { useState } from 'react'
import type { useColorSuggest } from '../hooks/useColorSuggest'
import { SliderField } from './SliderField'
import { row } from './styles'

interface Props {
  suggest: ReturnType<typeof useColorSuggest>
  hasRegions: boolean
  /** A reference image with a usable palette is loaded (needed by AI suggest). */
  hasReference: boolean
  hasSuggestions: boolean
  onAccept: () => void
  onReset: () => void
  minSim: number
  onMinSim: (percent: number) => void
  /** The selected region ids. */
  selected: ReadonlySet<number>
  /** Regions in folders that have a reference assigned. */
  assignedIds: ReadonlySet<number>
}

/** Color Suggestion: accept / reset, the AI modes, and the browser memory. */
export function SuggestControls({ suggest: s, hasRegions, hasReference, hasSuggestions, onAccept, onReset, minSim, onMinSim, selected, assignedIds }: Props) {
  const [assignedOnly, setAssignedOnly] = useState(false)
  const [selectedOnly, setSelectedOnly] = useState(false)
  const scope = selectedOnly && selected.size > 0 ? selected : undefined
  /** AI suggest's scope: the selection and/or the folders that have a reference. */
  const aiScope = assignedOnly ? new Set([...(scope ?? assignedIds)].filter((l) => assignedIds.has(l))) : scope
  return (
    <>
      <label>Color Suggestion</label>
      <div style={row}>
        <button disabled={!hasSuggestions} onClick={onAccept}>Accept all</button>
        <button disabled={!hasSuggestions} onClick={onReset}>Reset</button>
      </div>
      <label style={{ fontSize: 12 }} title="Suggest only for the regions you have selected (for example one character's folder: click Select on it), and keep the suggestions already made for the rest.">
        <input type="checkbox" checked={selectedOnly} onChange={(e) => setSelectedOnly(e.target.checked)} /> Selected regions only{selectedOnly ? ` (${selected.size})` : ''}
      </label>
      <label style={{ fontSize: 12 }} title="AI suggest fills only regions in folders that have a reference chosen, and leaves the other regions alone.">
        <input type="checkbox" checked={assignedOnly} onChange={(e) => setAssignedOnly(e.target.checked)} /> AI suggest: only folders with a reference{assignedOnly && assignedIds.size === 0 ? ' (none assigned yet)' : ''}
      </label>
      <div style={row}>
        <button
          disabled={!hasRegions || !hasReference || s.busy || (assignedOnly && aiScope?.size === 0)}
          onClick={() => s.aiSuggest(aiScope)}
          title="Matches each region to similar-looking parts of the reference with a vision model (DINOv3). Downloads about 25 MB on first use."
        >
          AI suggest (beta)
        </button>
        <button
          disabled={!hasRegions || s.busy}
          onClick={() => s.suggestFromFills(scope)}
          title="Copies the colors you already filled to similar-looking regions (grouped and merged regions count as examples). Uses the same model as AI suggest."
        >
          Suggest from my fills
        </button>
      </div>
      <div style={row}>
        <button disabled={!hasRegions || s.busy} onClick={() => s.rememberColors()} title="Saves your colored regions in this browser (nothing is uploaded) so later drawings can reuse them.">
          Remember my colors
        </button>
        <button disabled={!hasRegions || s.memCount === 0 || s.busy} onClick={() => s.suggestFromMemory(scope)} title="Colors uncolored regions like the most similar regions you remembered from earlier drawings.">
          Suggest from memory ({s.memCount})
        </button>
        <button disabled={s.memCount === 0} onClick={s.forgetMemory}>Forget</button>
      </div>
      <div style={row}>
        <button disabled={s.memCount === 0} onClick={s.exportMemory} title="Saves your memory as a file, to keep a backup or use it in another browser.">Export memory</button>
        <label style={{ fontSize: 12, minWidth: 0, maxWidth: '100%', overflow: 'hidden' }} title="Adds the examples from a memory file to your memory. Files made with another model version cannot be mixed.">
          Import memory <input type="file" accept="application/json,.json" style={{ maxWidth: '100%' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) s.importMemory(f); e.target.value = '' }} />
        </label>
      </div>
      <label style={{ fontSize: 12 }} title="AI suggest also uses your memory: regions that look almost the same as one you colored before get that color instead of a reference match.">
        <input type="checkbox" checked={s.blendMemory} onChange={(e) => s.setBlendMemory(e.target.checked)} /> Use memory in AI suggest
      </label>
      <label style={{ fontSize: 12 }} title="When you accept suggestions, remember which colors you changed and which you kept, in this browser only.">
        <input type="checkbox" checked={s.autoRemember} onChange={(e) => s.setAutoRemember(e.target.checked)} /> Learn from corrections
      </label>
      <SliderField label="Similarity" unit="%" value={minSim} min={0} max={100} onChange={onMinSim} />
      {s.status && <span style={{ fontSize: 12, opacity: 0.8 }}>{s.status}</span>}
    </>
  )
}
