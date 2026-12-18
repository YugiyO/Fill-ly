import type { CSSProperties } from 'react'
import { toHex } from '../../core/color'

const bare: CSSProperties = { background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit' }

/** The ▸ / ▾ button that opens and closes a section. */
export function Disclosure({ open, onToggle, title }: { open: boolean; onToggle: () => void; title: string }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onToggle() }}
      aria-expanded={open}
      title={title}
      style={{ ...bare, width: 14 }}
    >
      {open ? '▾' : '▸'}
    </button>
  )
}

/** Small color square; an empty one is dashed. */
export function ColorChip({ color }: { color: number | null }) {
  return (
    <span
      style={{
        width: 18, height: 18, borderRadius: 3, flex: 'none',
        background: color == null ? 'transparent' : toHex(color),
        border: color == null ? '1px dashed #888' : '1px solid #888',
      }}
    />
  )
}

/** A group's or folder's name: double-click (or the pencil) to rename; Enter saves, Escape cancels. */
export function EditableName({ editing, value, placeholder, hint, onStart, onSave, onCancel }: {
  editing: boolean
  value: string
  placeholder: string
  hint: string
  onStart: () => void
  onSave: (name: string) => void
  onCancel: () => void
}) {
  if (editing) {
    return (
      <input
        autoFocus
        defaultValue={value}
        placeholder={placeholder}
        size={12}
        onClick={(e) => e.stopPropagation()}
        onBlur={(e) => onSave(e.target.value.trim())}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') onCancel() }}
      />
    )
  }
  return (
    <>
      <span onDoubleClick={(e) => { e.stopPropagation(); onStart() }} title={`Double-click to rename. ${hint}`}>{value || placeholder}</span>
      <button type="button" onClick={(e) => { e.stopPropagation(); onStart() }} title="Rename" style={{ ...bare, opacity: 0.7 }}>✎</button>
    </>
  )
}

