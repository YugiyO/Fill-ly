import { useState } from 'react'

interface Props {
  title: string
  defaultOpen?: boolean
  /** Shown at the top-right of the header (stays visible when collapsed). */
  headerRight?: React.ReactNode
  /** Drag-and-drop handlers for the whole section, so it accepts drops even when collapsed. */
  dropProps?: Pick<React.HTMLAttributes<HTMLDivElement>, 'onDragOver' | 'onDragLeave' | 'onDrop'>
  /** Draw a highlight outline (e.g. while something is dragged over it). */
  highlight?: boolean
  children: React.ReactNode
}

/** Bordered control group with a show/hide arrow. Children stay mounted when hidden. */
export function Section({ title, defaultOpen = true, headerRight, dropProps, highlight, children }: Props) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div {...dropProps} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 8, minWidth: 0, padding: 10, border: '1px solid #444', borderRadius: 6, ...(highlight ? { outline: '2px solid #4c8dff' } : {}) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', font: 'inherit', fontSize: 12, fontWeight: 600, opacity: 0.8, textTransform: 'uppercase', textAlign: 'left', flex: 1 }}
      >
        <span style={{ width: 12 }}>{open ? '▾' : '▸'}</span>
        {title}
      </button>
      {headerRight}
      </div>
      <div style={{ display: open ? 'grid' : 'none', gridTemplateColumns: 'minmax(0, 1fr)', gap: 8, minWidth: 0 }}>{children}</div>
    </div>
  )
}
