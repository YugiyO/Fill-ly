import { createContext, useContext } from 'react'
import type { Folder } from '../../core/doc'
import type { ColorTable } from '../../core/fillLayer'
import type { RegionStats } from '../../core/regionStats'
import type { RegionDrag } from './useRegionDrag'

/** Everything the rows, groups and folders of the region list share, so they don't need a dozen props each. */
export interface PanelContext {
  stats: RegionStats
  colors: ColorTable // colors as shown (manual + suggestions)
  groups: number[][]
  /** Names given to groups, keyed by the group's first region id. */
  groupNames: Readonly<Record<number, string>>
  folders: Folder[]
  /** The reference images folders can use (one per character). */
  references: { id: number; name: string }[]
  onFolderReference: (index: number, reference: number | null) => void
  /** Regions that are in some group. */
  grouped: ReadonlySet<number>
  selected: ReadonlySet<number>
  /** Row click: replace selection; checkbox / Ctrl-click: toggle. */
  onSelect: (ids: number[], additive: boolean) => void
  /** Shift-click: select every listed region between the last clicked one and this one. */
  onSelectRange: (id: number) => void
  /** Merged regions: representative id -> all its parts (including the representative). */
  merged: ReadonlyMap<number, number[]>
  /** Area of every original (unmerged) region, to show the size of each part. */
  partArea: ArrayLike<number>
  previewPart: number | null
  onPreviewPart: (part: number) => void
  onUnmerge: (rep: number) => void
  onSplitOut: (rep: number, part: number) => void
  /** Merged regions whose parts are listed. */
  expandedMerges: ReadonlySet<number>
  onToggleMerge: (id: number) => void
  collapsed: ReadonlySet<string>
  onToggleCollapsed: (key: string) => void
  drag: RegionDrag
  /** Drop one region on an ungrouped region: make a new group of both. */
  onPair: (dragged: number, target: number) => void
  /** Drag drop: move region(s) into group `index`, or out of any group (null). */
  onMove: (dragged: number, groupIndex: number | null) => void
  onUngroup: (groupIndex: number) => void
  onRename: (rep: number, name: string) => void
  onRenameFolder: (index: number, name: string) => void
  onRemoveFolder: (index: number) => void
}

export const PanelCtx = createContext<PanelContext | null>(null)

export function usePanel(): PanelContext {
  const ctx = useContext(PanelCtx)
  if (!ctx) throw new Error('usePanel must be used inside the region panel')
  return ctx
}

/** Index of the folder holding this region id (a group is looked up by its first region), or -1. */
export const folderOf = (folders: { ids: number[] }[], id: number) => folders.findIndex((f) => f.ids.includes(id))
