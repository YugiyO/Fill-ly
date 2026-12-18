import { useEffect, useRef, useState } from 'react'

export type MenuItem = { label: string; onClick: () => void; disabled?: boolean; title?: string } | 'separator'
export interface Menu { label: string; items: MenuItem[] }

/** Top menu bar with drop-down menus (click to open, click outside or Esc to close). */
export function MenuBar({ menus, status }: { menus: Menu[]; status?: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open === null) return
    const onDown = (e: MouseEvent) => { if (!bar.current?.contains(e.target as Node)) setOpen(null) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div ref={bar} style={{ display: 'flex', alignItems: 'center', gap: 4, position: 'relative', borderBottom: '1px solid #444', paddingBottom: 8 }}>
      {menus.map((m, i) => (
        <div key={m.label} style={{ position: 'relative' }}>
          <button
            onClick={() => setOpen(open === i ? null : i)}
            onMouseEnter={() => { if (open !== null) setOpen(i) }}
            aria-haspopup="menu"
            aria-expanded={open === i}
            style={{ background: open === i ? '#333' : 'transparent', border: '1px solid transparent', padding: '4px 12px', cursor: 'pointer' }}
          >
            {m.label} ▾
          </button>
          {open === i && (
            <div
              role="menu"
              style={{ position: 'absolute', top: '100%', left: 0, zIndex: 20, minWidth: 220, marginTop: 2, padding: 4, background: '#222', border: '1px solid #555', borderRadius: 6, boxShadow: '0 6px 16px rgba(0,0,0,0.45)', display: 'grid' }}
            >
              {m.items.map((it, j) =>
                it === 'separator' ? (
                  <div key={j} style={{ height: 1, background: '#444', margin: '4px 0' }} />
                ) : (
                  <button
                    key={it.label}
                    role="menuitem"
                    disabled={it.disabled}
                    title={it.title}
                    onClick={() => { setOpen(null); it.onClick() }}
                    style={{ textAlign: 'left', background: 'transparent', border: 'none', padding: '6px 10px', cursor: it.disabled ? 'default' : 'pointer', opacity: it.disabled ? 0.45 : 1 }}
                  >
                    {it.label}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
      {status && <span style={{ marginLeft: 'auto', fontSize: 12, opacity: 0.8 }}>{status}</span>}
    </div>
  )
}
