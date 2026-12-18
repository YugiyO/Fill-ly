import { useRef, useState } from 'react'
import { DEFAULT_PALETTE_OPTS, type PaletteOptions } from '../core/extractPalette'
import { paletteGroups, type PaletteState } from '../core/paletteGroups'
import { type Swatch } from '../core/swatch'
import { readDataUrl, toImageData } from '../core/images'
import type { LoadedReference } from '../core/projectIO'
import type { PaletteRequest, PaletteResponse } from '../workers/paletteWorker'
import { usePalette } from './usePalette'

/** One reference image (e.g. one character's colors) with its own palette edits. */
export interface Reference {
  id: number
  name: string
  image: ImageData
  src: string // data URL, kept for Save project
  /** Palette edits saved while another reference is active; the active one lives in `palette`. */
  palette: PaletteState | null
}

const FRESH: PaletteState = { opts: DEFAULT_PALETTE_OPTS, removed: [], moved: [], custom: [] }

/** Extract a palette in a one-off worker (for references that are not the active one). */
function extractAsync(image: ImageData, opts: PaletteOptions): Promise<PaletteResponse> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('../workers/paletteWorker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<PaletteResponse>) => { w.terminate(); resolve(e.data) }
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message || 'Palette extraction failed.')) }
    const req: PaletteRequest = { id: 0, rgba: image.data.slice(), opts }
    w.postMessage(req, [req.rgba.buffer])
  })
}

/**
 * Several reference images, one of them active. The active one drives the palette panel and eyedropper
 * (`palette`); the others keep their palette edits and are read on demand by `paletteOf` when suggesting.
 */
export function useReferences() {
  const [list, setList] = useState<Reference[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const nextId = useRef(1)
  const active = list.find((r) => r.id === activeId) ?? null
  const palette = usePalette(active?.image ?? null)
  const cache = useRef(new Map<string, { swatches: Swatch[]; lineColors: Swatch[] }>())

  /** The list with the active reference's current palette edits saved into it. */
  const saved = (): Reference[] => list.map((r) => (r.id === activeId ? { ...r, palette: palette.snapshot() } : r))
  const show = (id: number | null, from: Reference[]) => {
    palette.restore(from.find((r) => r.id === id)?.palette ?? FRESH)
    setActiveId(id)
  }

  const add = async (file: File) => {
    const [image, src] = await Promise.all([toImageData(file), readDataUrl(file)])
    const ref: Reference = { id: nextId.current++, name: file.name.replace(/\.[^.]+$/, '') || 'Reference', image, src, palette: null }
    const next = [...saved(), ref]
    setList(next)
    show(ref.id, next)
  }
  const select = (id: number) => {
    if (id === activeId) return
    const next = saved()
    setList(next)
    show(id, next)
  }
  const rename = (id: number, name: string) => setList((l) => l.map((r) => (r.id === id ? { ...r, name } : r)))
  const remove = (id: number) => {
    const next = saved().filter((r) => r.id !== id)
    setList(next)
    cache.current.clear()
    if (id === activeId) show(next[0]?.id ?? null, next)
  }
  /** A loaded project replaces everything. */
  const load = (refs: LoadedReference[], active: number | null) => {
    const next = refs.map((r): Reference => ({ id: r.id, name: r.name, image: r.image, src: r.src, palette: r.palette }))
    nextId.current = Math.max(0, ...next.map((r) => r.id)) + 1
    cache.current.clear()
    setList(next)
    show(active, next)
  }
  /** For Save project: every reference with its palette edits. */
  const toSave = () => saved().map((r) => ({ id: r.id, name: r.name, src: r.src, palette: r.palette }))

  /** The base colors (and palette options) of any reference, with that reference's own palette edits applied. */
  const paletteOf = async (id: number): Promise<{ swatches: Swatch[]; opts: PaletteOptions }> => {
    if (id === activeId) return { swatches: palette.groups.base, opts: palette.opts }
    const ref = list.find((r) => r.id === id)
    if (!ref) return { swatches: [], opts: DEFAULT_PALETTE_OPTS }
    const st = ref.palette ?? FRESH
    const key = id + JSON.stringify(st.opts)
    let ex = cache.current.get(key)
    if (!ex) { ex = await extractAsync(ref.image, st.opts); cache.current.set(key, ex) }
    const { groups } = paletteGroups(ex.swatches, ex.lineColors, { custom: st.custom, removed: new Set(st.removed), moved: new Map(st.moved) })
    return { swatches: groups.base, opts: st.opts }
  }

  return { list, active, activeId, palette, add, select, rename, remove, load, toSave, paletteOf }
}
