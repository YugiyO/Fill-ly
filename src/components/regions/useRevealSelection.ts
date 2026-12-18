import { useEffect, useRef, useState } from 'react'

/**
 * Which list sections (user folders 'F<i>', groups 'g<rep>', 'ungrouped') are collapsed, and: when a region
 * becomes selected (e.g. clicked on the canvas) open the sections around it and scroll its row into view.
 */
export function useRevealSelection(selected: ReadonlySet<number>, groups: number[][], folders: { ids: number[] }[]) {
  const listRef = useRef<HTMLDivElement>(null)
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [scrollReq, setScrollReq] = useState<{ id: number } | null>(null) // row to bring into view after the next render
  const toggle = (key: string) =>
    setCollapsed((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n })

  // Reset during render: no effect needed to set state.
  const [prevSel, setPrevSel] = useState(selected)
  if (prevSel !== selected) {
    setPrevSel(selected)
    const added = [...selected].filter((id) => !prevSel.has(id))
    if (added.length > 0) {
      const id = added[added.length - 1]
      const g = groups.find((x) => x.includes(id))
      const fi = folders.findIndex((f) => f.ids.includes(g ? g[0] : id))
      const keys: string[] = [] // every section around this region: its user folder and its group
      if (fi >= 0) keys.push('F' + fi)
      if (g) keys.push('g' + g[0])
      else if (fi < 0) keys.push('ungrouped')
      if (keys.some((k) => collapsed.has(k))) setCollapsed((c) => { const n = new Set(c); for (const k of keys) n.delete(k); return n })
      setScrollReq({ id })
    }
  }

  useEffect(() => {
    if (!scrollReq) return
    // Runs after the sections opened, so the row exists. Scrolls only the list, not the page.
    const list = listRef.current
    const rowEl = list?.querySelector<HTMLElement>(`[data-region="${scrollReq.id}"]`)
    if (!list || !rowEl) return
    const l = list.getBoundingClientRect()
    const r = rowEl.getBoundingClientRect()
    if (r.top < l.top) list.scrollTop -= l.top - r.top + 4
    else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom + 4
  }, [scrollReq])

  return { listRef, collapsed, toggle }
}
