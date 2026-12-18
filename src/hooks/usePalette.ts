import { useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_PALETTE_OPTS, type PaletteOptions } from '../core/extractPalette'
import { paletteGroups, type Category, type PaletteState } from '../core/paletteGroups'
import { type Swatch } from '../core/swatch'
import type { PaletteRequest, PaletteResponse } from '../workers/paletteWorker'

const without = (s: ReadonlySet<number>, color: number) => (s.has(color) ? new Set([...s].filter((x) => x !== color)) : s)

/**
 * The reference's palette: k-means swatches from a worker, plus the user's edits
 * (colors added by hand, deleted, or dragged to another section).
 */
export function usePalette(reference: ImageData | null) {
  const [swatches, setSwatches] = useState<Swatch[]>([])
  const [lineColors, setLineColors] = useState<Swatch[]>([])
  const [opts, setOpts] = useState<PaletteOptions>(DEFAULT_PALETTE_OPTS)
  const [custom, setCustom] = useState<number[]>([]) // colors added by hand
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set())
  const [moved, setMoved] = useState<ReadonlyMap<number, Category>>(new Map())

  // Palette extraction (k-means in Lab) runs in its own worker; stale responses are dropped.
  const worker = useRef<Worker | null>(null)
  const reqId = useRef(0)
  useEffect(() => {
    const w = new Worker(new URL('../workers/paletteWorker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<PaletteResponse>) => {
      if (e.data.id === reqId.current) { setSwatches(e.data.swatches); setLineColors(e.data.lineColors) }
    }
    worker.current = w
    return () => w.terminate()
  }, [])
  useEffect(() => {
    if (!reference || !worker.current) return
    const req: PaletteRequest = { id: ++reqId.current, rgba: reference.data.slice(), opts }
    worker.current.postMessage(req, [req.rgba.buffer])
  }, [reference, opts])

  // Extracted swatches plus the user's own colors (shown in whichever section they were added to).
  const { all, groups } = useMemo(() => paletteGroups(swatches, lineColors, { custom, removed, moved }), [swatches, lineColors, custom, removed, moved])
  // Swatches the user deleted are left out of the palette view and of suggestions.
  const active = useMemo(() => all.filter((s) => !removed.has(s.color)), [all, removed])
  const deleted = useMemo(() => [...all, ...lineColors].filter((s) => removed.has(s.color)), [all, lineColors, removed])

  const addMany = (cat: Category, colors: number[]) => {
    setCustom((c) => [...c, ...colors.filter((x) => !c.includes(x))])
    setMoved((m) => { const n = new Map(m); for (const x of colors) n.set(x, cat); return n })
    setRemoved((r) => (colors.some((x) => r.has(x)) ? new Set([...r].filter((x) => !colors.includes(x))) : r))
  }
  const moveTo = (color: number, cat: Category) => {
    setMoved((m) => new Map(m).set(color, cat))
    setRemoved((r) => without(r, color))
  }

  return {
    opts, setOpts, groups, active, deleted,
    /** Colors the user picked or imported join the palette in section `cat`. */
    addMany,
    add: (cat: Category, color: number) => addMany(cat, [color]),
    moveTo,
    remove: (color: number) => setRemoved((r) => new Set(r).add(color)),
    restoreAll: () => setRemoved(new Set()),
    snapshot: (): PaletteState => ({ opts, removed: [...removed], moved: [...moved], custom }),
    restore: (p: { opts: PaletteOptions; removed: number[]; moved: [number, Category][]; custom?: number[] }) => {
      setOpts(p.opts)
      setRemoved(new Set(p.removed))
      setMoved(new Map(p.moved))
      setCustom(p.custom ?? [])
    },
  }
}
