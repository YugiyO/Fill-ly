import { useEffect, useRef, useState } from 'react'
import * as ops from '../core/docOps'
import type { RegionStats } from '../core/regionStats'
import { toHex } from '../core/color'
import type { DocumentState } from './useDocument'
import { useShortcuts } from './useShortcuts'

interface Inputs {
  document: DocumentState
  /** Colors as shown (manual + suggestions). */
  shown: ops.Shown
  stats: RegionStats | null
  /** Deleted and merged-away ids: they can't stay selected. */
  inactive: ReadonlySet<number>
  autoGroup: boolean
}

/**
 * Selecting regions and editing them: coloring, grouping, merging, making regions unfillable.
 * Every edit builds one new Doc (one undo step) via core/docOps. Shortcuts: Ctrl+A select all,
 * Ctrl+D deselect, Ctrl+G group, Ctrl+M merge, Delete = unfillable.
 */
export function useEditor({ document, shown, stats, inactive, autoGroup }: Inputs) {
  const { doc, commit, change } = document
  const { groups, deleted } = doc
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set())
  const [previewPart, setPreviewPart] = useState<number | null>(null) // a part of a merged region shown on the canvas
  const [pickColor, setPickColor] = useState('#ff8800')
  const [clickToFill, setClickToFill] = useState(false)
  const colorRef = useRef<HTMLInputElement>(null)

  // Selected ids that stopped being regions (deleted / merged away, e.g. after Undo) are dropped.
  if ([...selected].some((id) => inactive.has(id))) setSelected(new Set([...selected].filter((id) => !inactive.has(id))))

  const applyColor = (hex: string, targets: Iterable<number> = selected) => {
    const ids = [...targets]
    if (ids.length > 0) commit(ops.applyColor(doc, ids, parseInt(hex.slice(1), 16), autoGroup))
  }
  // Regions that move together: a grouped region stands for its whole group.
  const expand = (r: number) => groups.find((g) => g.includes(r)) ?? [r]
  const toggle = (ids: number[]) => {
    const next = new Set(selected)
    const allIn = ids.every((m) => next.has(m))
    for (const m of ids) {
      if (allIn) next.delete(m)
      else next.add(m)
    }
    setSelected(next)
  }
  /** A click on the canvas. */
  const selectRegion = (r: number, additive: boolean) => {
    setPreviewPart(null)
    // With auto-group on, groups follow colors, so a click recolors only this region.
    const members = autoGroup ? [r] : expand(r)
    if (additive) toggle(members)
    else if (selected.size === members.length && members.every((m) => selected.has(m))) setSelected(new Set()) // clicking the only selected region again unselects it
    else {
      setSelected(new Set(members))
      if (clickToFill) applyColor(pickColor, members)
    }
  }
  /** A click in the region list. */
  const panelSelect = (ids: number[], additive: boolean) => (additive ? toggle(ids) : setSelected(new Set(ids)))
  /** Paint every fillable region (not unfillable, not empty) with the current color. */
  const fillAll = () => {
    if (!stats) return
    const ids: number[] = []
    for (let id = 1; id <= stats.count; id++) if (stats.area[id] > 0 && !deleted.has(id)) ids.push(id)
    applyColor(pickColor, ids)
  }
  /** Dragging a selected region moves the whole selection. */
  const dragSet = (r: number) => (selected.has(r) ? [...selected] : [r])
  const groupSelected = () => change(ops.groupRegions(doc, [...selected]))
  const makeUnfillable = (dragged: number) => change(ops.makeUnfillable(doc, dragSet(dragged)))
  const deleteSelected = () => { if (selected.size > 0) makeUnfillable([...selected][0]) }
  const mergeSelected = () => {
    const merged = stats && ops.mergeRegions(doc, shown, stats.area, selected)
    if (!merged) return
    commit(merged.doc)
    setSelected(new Set([merged.rep]))
  }
  const unmerge = (rep: number) => {
    const r = ops.unmerge(doc, shown, rep)
    if (!r) return
    commit(r.doc)
    setSelected(new Set(r.parts))
  }
  const selectAll = () => {
    if (!stats) return
    const ids = new Set<number>()
    for (let id = 1; id <= stats.count; id++) if (stats.area[id] > 0) ids.add(id)
    setSelected(ids)
  }
  /** Eyedropper / swatch: becomes the current color and recolors the selection. */
  const pickFromReference = (color: number) => {
    const hex = toHex(color)
    setPickColor(hex)
    applyColor(hex)
  }

  useShortcuts([
    { key: 'd', mod: true, shift: false, run: () => setSelected(new Set()) }, // also blocks the browser's "bookmark page"
    { key: 'a', mod: true, shift: false, when: !!stats, run: selectAll },
    { key: 'g', mod: true, shift: false, run: groupSelected }, // blocks the browser's "find next"
    { key: 'm', mod: true, shift: false, run: mergeSelected }, // Cmd+M is reserved by macOS, so use Ctrl there
    { key: 'Delete', mod: false, shift: false, run: deleteSelected }, // moves the selection to "Fill No-need Regions"
  ])

  // Commit one history entry per finished pick (native 'change'), not per drag step.
  useEffect(() => {
    const el = colorRef.current
    if (!el) return
    const onChange = () => applyColor(el.value)
    el.addEventListener('change', onChange)
    return () => el.removeEventListener('change', onChange)
  })

  return {
    selected, previewPart, pickColor, setPickColor, clickToFill, setClickToFill, colorRef,
    togglePreviewPart: (part: number) => setPreviewPart((p) => (p === part ? null : part)),
    applyColor, selectRegion, panelSelect, fillAll, dragSet, groupSelected, makeUnfillable, mergeSelected, unmerge, pickFromReference,
    /** The region ids changed: forget the selection and the previewed part. */
    reset: () => { setSelected(new Set()); setPreviewPart(null) },
  }
}

export type Editor = ReturnType<typeof useEditor>
