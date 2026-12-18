import type { Reference } from '../hooks/useReferences'
import { row } from './styles'

interface Props {
  references: Reference[]
  activeId: number | null
  onAdd: (file: File) => void
  onSelect: (id: number) => void
  onRename: (id: number, name: string) => void
  onRemove: (id: number) => void
}

/** The reference images (e.g. one per character): add, switch, rename, remove. Folders pick one of them to use. */
export function ReferencePicker({ references, activeId, onAdd, onSelect, onRename, onRemove }: Props) {
  const active = references.find((r) => r.id === activeId)
  return (
    <>
      <label>
        Reference{references.length > 0 ? 's' : ''}{' '}
        <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) onAdd(f); e.target.value = '' }} title="Add a reference image. With several characters, add one reference per character, then pick it on each character's folder." />
      </label>
      {active && (
        <div style={row}>
          {references.length > 1 && (
            <select value={active.id} onChange={(e) => onSelect(Number(e.target.value))} title="The reference shown below (palette and eyedropper)">
              {references.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
          <input value={active.name} onChange={(e) => onRename(active.id, e.target.value)} style={{ width: 120 }} title="Name of this reference" />
          <button onClick={() => onRemove(active.id)} title="Remove this reference (folders using it go back to the first reference)">Remove</button>
        </div>
      )}
    </>
  )
}
