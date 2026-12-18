import { useRef, useState } from 'react'
import { toHex } from '../core/color'
import { type Category } from '../core/paletteGroups'
import { type PaletteOptions } from '../core/extractPalette'
import { type Swatch } from '../core/swatch'
import { AddColorButton } from './AddColorButton'
import { Section } from './Section'
import { SliderField } from './SliderField'

const HIGHLIGHT: React.CSSProperties = { outline: '2px solid #4c8dff' }
const CATEGORIES: Category[] = ['base', 'light', 'shadow', 'line']
const label = (c: Category) => (c === 'line' ? 'Line art' : c[0].toUpperCase() + c.slice(1))

interface Props {
  groups: Record<Category, Swatch[]>
  /** Drop on a section: move the swatch there (a deleted swatch is restored into it). */
  onMove: (color: number, cat: Category) => void
  opts: PaletteOptions
  onOpts: (o: PaletteOptions) => void
  onPick: (color: number) => void
  onRemove: (color: number) => void
  /** Add a custom color to a section. */
  onAdd: (cat: Category, color: number) => void
  /** Deleted swatches, shown in their own section; drag one back into a section to restore it. */
  deleted: Swatch[]
  onRestoreAll: () => void
}

/** Drag and drop of swatches: `source` makes a swatch draggable, `target` makes a drop zone; `over` is the zone under the pointer. */
function useSwatchDrag() {
  const dragging = useRef<number | null>(null)
  const [over, setOver] = useState<string | null>(null)
  return {
    over,
    source: (color: number) => ({
      draggable: true,
      onDragStart: (e: React.DragEvent) => { dragging.current = color; e.dataTransfer.setData('text/plain', String(color)); e.dataTransfer.effectAllowed = 'move' },
      onDragEnd: () => { dragging.current = null; setOver(null) },
    }),
    /** Handlers for a drop zone named `key`; an inner zone (e.g. a Bin) handles the drop, not the section around it. */
    target: (key: string, action: (color: number) => void) => ({
      onDragOver: (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; setOver(key) },
      onDragLeave: () => setOver((o) => (o === key ? null : o)),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setOver(null)
        if (dragging.current !== null) action(dragging.current)
        dragging.current = null
      },
    }),
  }
}

function SwatchChip({ color, title, faded, onClick, drag }: { color: number; title: string; faded?: boolean; onClick?: () => void; drag: ReturnType<typeof useSwatchDrag> }) {
  return (
    <button
      {...drag.source(color)}
      onClick={onClick}
      title={title}
      style={{ width: 44, height: 44, background: toHex(color), border: '2px solid #888', borderRadius: 6, cursor: 'grab', opacity: faded ? 0.6 : 1 }}
    />
  )
}

export function PalettePanel({ groups, onMove, opts, onOpts, onPick, onRemove, onAdd, deleted, onRestoreAll }: Props) {
  const drag = useSwatchDrag()

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <Section title="Palette settings">
        <SliderField label="Swatches" value={opts.k} min={2} max={32} onChange={(k) => onOpts({ ...opts, k })} />
        <label><input type="checkbox" checked={opts.ignoreWhite} onChange={(e) => onOpts({ ...opts, ignoreWhite: e.target.checked })} /> Ignore white</label>
        <span style={{ fontSize: 12, opacity: 0.7 }}>Drag a swatch to another group to move it. Drop it on a Bin or on Deleted colors to delete it; drag it back out to restore it.</span>
      </Section>
      {CATEGORIES.map((cat) => (
        <Section
          key={cat}
          title={`${label(cat)} colors (${groups[cat].length})`}
          dropProps={drag.target(cat, (c) => onMove(c, cat))}
          highlight={drag.over === cat}
          headerRight={
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <AddColorButton title={`Add a color to ${label(cat)} colors`} onAdd={(c) => onAdd(cat, c)} />
              <div
                {...drag.target('bin-' + cat, onRemove)}
                title="Drag a swatch here to delete it"
                aria-label="Bin: drop a swatch to delete it"
                style={{ padding: '2px 8px', border: '1px dashed #888', borderRadius: 6, fontSize: 14, ...(drag.over === 'bin-' + cat ? HIGHLIGHT : {}) }}
              >
                🗑
              </div>
            </div>
          }
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', minHeight: 48, borderRadius: 6 }}>
            {groups[cat].map((s) => (
              <SwatchChip key={s.color} color={s.color} drag={drag} onClick={() => onPick(s.color)} title={`${toHex(s.color)} (${Math.round(s.share * 100)}%)`} />
            ))}
          </div>
        </Section>
      ))}
      <Section
        title={`Deleted colors (${deleted.length})`}
        dropProps={drag.target('deleted', onRemove)}
        highlight={drag.over === 'deleted'}
        headerRight={<button disabled={deleted.length === 0} onClick={onRestoreAll} style={{ fontSize: 12 }}>Restore all</button>}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', minHeight: 48, borderRadius: 6, border: '1px dashed #666', padding: 4 }}>
          {deleted.length === 0 && <span style={{ fontSize: 12, opacity: 0.7 }}>Drag swatches here to delete them.</span>}
          {deleted.map((s) => (
            <SwatchChip key={s.color} color={s.color} drag={drag} faded title={`${toHex(s.color)}. Drag into a section to restore it.`} />
          ))}
        </div>
      </Section>
    </div>
  )
}
