import { Section } from './Section'
import { SliderField } from './SliderField'
import { row } from './styles'

interface Props {
  on: boolean
  onToggle: (on: boolean) => void
  brush: number
  onBrush: (px: number) => void
  count: number
  onUndo: () => void
  onClear: () => void
}

/** The scribble tool: draw over a gap in the line art so color can't leak. */
export function ScribbleSection({ on, onToggle, brush, onBrush, count, onUndo, onClear }: Props) {
  return (
    <Section title="Scribble (close gaps)">
      <label title="Draw over a gap in the line art so color can't leak. Selecting regions is paused while this is on.">
        <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} /> Scribble tool
      </label>
      <SliderField label="Brush size" unit="px" value={brush} min={1} max={40} onChange={onBrush} />
      <div style={row}>
        <button disabled={count === 0} onClick={onUndo}>Undo scribble</button>
        <button disabled={count === 0} onClick={onClear}>Clear all</button>
      </div>
      <span style={{ fontSize: 12, opacity: 0.7 }}>{count} scribble{count === 1 ? '' : 's'}. They only help find regions and are not exported.</span>
    </Section>
  )
}
