import { useState } from 'react'

interface Props {
  /** Ids of regions excluded from filling. */
  ids: number[]
  /** Drop: exclude the dragged region(s) from filling. */
  onDelete: (dragged: number) => void
  onRestoreAll: () => void
}

/** Separate panel for regions that can't be filled. Drag regions in; drag them out to restore. */
export function UnfillablePanel({ ids, onDelete, onRestoreAll }: Props) {
  const [open, setOpen] = useState(true)
  const [over, setOver] = useState(false)

  const drop = (e: React.DragEvent) => {
    e.preventDefault()
    setOver(false)
    const id = Number(e.dataTransfer.getData('text/plain'))
    if (id > 0) onDelete(id)
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
      onDrop={drop}
      style={{ borderRadius: 6, ...(over ? { outline: '2px solid #4c8dff' } : {}) }}
    >
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          title={open ? 'Hide' : 'Show'}
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', width: 14 }}
        >
          {open ? '▾' : '▸'}
        </button>
        <strong style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>Fill No-need Regions ({ids.length})</strong>
        <button style={{ marginLeft: 'auto', flex: 'none', fontSize: 12 }} disabled={ids.length === 0} onClick={onRestoreAll}>Restore all</button>
      </div>
      <div style={{ fontSize: 11, opacity: 0.6 }}>Delete key or moves the selected regions here</div>
    <div
      style={{ display: 'grid', gap: 6, padding: 10, border: '1px solid #444', borderRadius: 6 }}
    >
      <div style={{ display: open ? 'grid' : 'none', gap: 2 }}>
        <span style={{ fontSize: 12, opacity: 0.7 }}>Drag regions here, or select them and press Delete, to exclude them from filling. Drag one back to the Regions list to restore it.</span>
        <div style={{ maxHeight: '25vh', overflowY: 'auto', minHeight: 28, display: 'grid', gap: 2 }}>
          {ids.map((id) => (
            <div
              key={id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', String(id))}
              style={{ padding: '2px 6px', cursor: 'grab', opacity: 0.8 }}
            >
              #{id}
            </div>
          ))}
        </div>
      </div>
    </div>
    </div>
  )
}
