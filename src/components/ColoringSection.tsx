import type { ReactNode, RefObject } from 'react'
import { Section } from './Section'
import { row } from './styles'

interface Props {
  /** The native color input; App listens for its 'change' event to commit one undo step per finished pick. */
  colorRef: RefObject<HTMLInputElement | null>
  pickColor: string
  onPickColor: (hex: string) => void
  hasSelection: boolean
  clickToFill: boolean
  onClickToFill: (v: boolean) => void
  autoGroup: boolean
  onAutoGroup: (v: boolean) => void
  onApply: () => void
  canFillAll: boolean
  onFillAll: () => void
  /** The suggestion controls. */
  children: ReactNode
}

/** Pick a color, apply it to the selection, and suggest colors. */
export function ColoringSection(p: Props) {
  return (
    <Section title="Coloring">
      <label>Color <input ref={p.colorRef} type="color" value={p.pickColor} onChange={(e) => p.onPickColor(e.target.value)} disabled={!p.hasSelection} /></label>
      <label><input type="checkbox" checked={p.clickToFill} onChange={(e) => p.onClickToFill(e.target.checked)} /> Click to fill</label>
      <label title="Regions that get the same color join one group">
        <input type="checkbox" checked={p.autoGroup} onChange={(e) => p.onAutoGroup(e.target.checked)} /> Auto-group same color
      </label>
      <div style={row}>
        <button disabled={!p.hasSelection} onClick={p.onApply}>Apply color</button>
        <button disabled={!p.canFillAll} onClick={p.onFillAll} title="Fill every fillable region with the current color">Fill all regions</button>
      </div>
      {p.children}
    </Section>
  )
}
