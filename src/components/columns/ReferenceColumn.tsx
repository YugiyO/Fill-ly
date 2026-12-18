import type { useReferences } from '../../hooks/useReferences'
import { PalettePanel } from '../PalettePanel'
import { ReferencePicker } from '../ReferencePicker'
import { ReferenceView } from '../ReferenceView'
import { Section } from '../Section'

interface Props {
  refs: ReturnType<typeof useReferences>
  /** Eyedropper / swatch click. */
  onPick: (color: number) => void
  onRemoveReference: (id: number) => void
}

/** Far-right column: the reference images, the active one with its eyedropper, and its palette. */
export function ReferenceColumn({ refs, onPick, onRemoveReference }: Props) {
  const palette = refs.palette
  const reference = refs.active?.image ?? null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12, minWidth: 0 }}>
      <ReferencePicker references={refs.list} activeId={refs.activeId} onAdd={refs.add} onSelect={refs.select} onRename={refs.rename} onRemove={onRemoveReference} />
      {reference && (
        <Section title="Reference image">
          <ReferenceView image={reference} onPick={onPick} />
        </Section>
      )}
      {reference || palette.active.length > 0 ? (
        <PalettePanel
          groups={palette.groups}
          onMove={palette.moveTo}
          onRemove={palette.remove}
          onAdd={palette.add}
          deleted={palette.deleted}
          onRestoreAll={palette.restoreAll}
          opts={palette.opts}
          onOpts={palette.setOpts}
          onPick={onPick}
        />
      ) : (
        <p>Load a reference image to use the eyedropper and palette, or import a palette from the Import menu.</p>
      )}
    </div>
  )
}
