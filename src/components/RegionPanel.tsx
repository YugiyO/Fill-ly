import { useRef, useState } from 'react'
import type { Folder } from '../core/doc'
import type { ColorTable } from '../core/fillLayer'
import type { RegionStats } from '../core/regionStats'
import { FolderBlock } from './regions/FolderBlock'
import { GroupBlock } from './regions/GroupBlock'
import { RegionRow } from './regions/RegionRow'
import { Disclosure } from './regions/small'
import { headerStyle } from './styles'
import { folderOf, PanelCtx, type PanelContext } from './regions/PanelContext'
import { useRegionDrag } from './regions/useRegionDrag'
import { useRevealSelection } from './regions/useRevealSelection'

interface Props {
  stats: RegionStats
  colors: ColorTable // colors as shown (manual + suggestions)
  groups: number[][]
  /** Names given to groups, keyed by the group's first region id. */
  groupNames: Readonly<Record<number, string>>
  onRename: (rep: number, name: string) => void
  /** Folders of regions/groups (e.g. characters), their creation from the selection, rename and removal. */
  folders: Folder[]
  references: { id: number; name: string }[]
  onFolderReference: (index: number, reference: number | null) => void
  onFolderSelected: () => void
  onRenameFolder: (index: number, name: string) => void
  onRemoveFolder: (index: number) => void
  /** Drop a group (all its regions) or a region on a folder. */
  onAddToFolder: (index: number, ids: number[]) => void
  /** Drag a folder onto another folder: move it to that position. */
  onMoveFolder: (from: number, to: number) => void
  selected: ReadonlySet<number>
  /** Row click: replace selection; checkbox / Ctrl-click: toggle. */
  onSelect: (ids: number[], additive: boolean) => void
  /** Drag drop: move region(s) into group `index`, or out of any group (null). */
  onMove: (dragged: number, groupIndex: number | null) => void
  /** Drop one region on an ungrouped region: make a new group of both. */
  onPair: (dragged: number, target: number) => void
  onUngroup: (groupIndex: number) => void
  /** Group the currently selected regions (needs 2+). */
  onGroupSelected: () => void
  /** Fuse the selected regions into one region. */
  onMerge: () => void
  onUnmerge: (rep: number) => void
  /** Merged regions: representative id -> all its parts (including the representative). */
  merged: ReadonlyMap<number, number[]>
  /** Area of every original (unmerged) region, to show the size of each part. */
  partArea: ArrayLike<number>
  /** Take one part out of a merged region. */
  onSplitOut: (rep: number, part: number) => void
  /** The part currently shown on the canvas, and a click on a part row to show it. */
  previewPart: number | null
  onPreviewPart: (part: number) => void
}

/** Layer-style list of every region; groups and folders are sections you can drag regions into or out of. */
export function RegionPanel(props: Props) {
  const { stats, groups, folders, selected, onMove, onGroupSelected, onMerge, onFolderSelected, onAddToFolder, onMoveFolder } = props
  const [open, setOpen] = useState(true)
  const [help, setHelp] = useState(false)
  const { listRef, collapsed, toggle } = useRevealSelection(selected, groups, folders)
  const drag = useRegionDrag({ groups, selected, onMoveFolder, onAddToFolder })
  const [expandedMerges, setExpandedMerges] = useState<ReadonlySet<number>>(new Set()) // merged regions whose parts are listed
  const toggleMerge = (id: number) => setExpandedMerges((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  // Shift-click selects the listed rows between the last clicked row (the anchor) and this one.
  const anchor = useRef<number | null>(null)
  const onSelect = (ids: number[], additive: boolean) => {
    if (ids.length === 1) anchor.current = ids[0]
    props.onSelect(ids, additive)
  }
  const onSelectRange = (id: number) => {
    const listed = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-region]') ?? [])].map((el) => Number(el.dataset.region))
    const a = anchor.current === null ? -1 : listed.indexOf(anchor.current)
    const b = listed.indexOf(id)
    if (a < 0 || b < 0) { onSelect([id], false); return }
    props.onSelect(listed.slice(Math.min(a, b), Math.max(a, b) + 1), false)
  }

  const grouped = new Set(groups.flat())
  const inFolder = new Set(folders.flatMap((f) => f.ids))
  let activeCount = 0
  const ungrouped: number[] = []
  for (let id = 1; id <= stats.count; id++) {
    if (stats.area[id] <= 0) continue
    activeCount++
    if (!grouped.has(id) && !inFolder.has(id)) ungrouped.push(id)
  }

  const ctx: PanelContext = {
    stats, colors: props.colors, groups, groupNames: props.groupNames, folders, grouped, selected, onSelect, onSelectRange,
    merged: props.merged, partArea: props.partArea, previewPart: props.previewPart, onPreviewPart: props.onPreviewPart,
    onUnmerge: props.onUnmerge, onSplitOut: props.onSplitOut, expandedMerges, onToggleMerge: toggleMerge,
    collapsed, onToggleCollapsed: toggle, drag, onPair: props.onPair, onMove, onUngroup: props.onUngroup,
    onRename: props.onRename, onRenameFolder: props.onRenameFolder, onRemoveFolder: props.onRemoveFolder,
    references: props.references, onFolderReference: props.onFolderReference,
  }
  const dropUngrouped = drag.dropRegion('ungrouped', (d) => onMove(d, null))

  return (
    <PanelCtx.Provider value={ctx}>
      <div style={{ display: 'grid', gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
          <Disclosure open={open} onToggle={() => setOpen(!open)} title={open ? 'Hide regions' : 'Show regions'} />
          <strong style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>Fillable Regions ({activeCount})</strong>
          <span
            tabIndex={0}
            role="img"
            aria-label="Help"
            onMouseEnter={() => setHelp(true)}
            onMouseLeave={() => setHelp(false)}
            onFocus={() => setHelp(true)}
            onBlur={() => setHelp(false)}
            style={{ cursor: 'help', width: 16, height: 16, borderRadius: '50%', border: '1px solid #888', fontSize: 11, lineHeight: '14px', textAlign: 'center', opacity: 0.8 }}
          >
            i
          </span>
          {help && (
            <div style={{ position: 'absolute', top: '100%', left: 0, zIndex: 10, marginTop: 4, padding: 8, width: 200, fontSize: 12, background: '#222', border: '1px solid #555', borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.4)' }}>
              Check to select. Drag a region onto a group to add it, onto "Ungrouped" to remove it, or onto another region to group them.
            </div>
          )}
        </div>
        <div style={{ fontSize: 11, opacity: 0.6 }}>Ctrl+A select all · Ctrl+D deselect</div>
        <div style={{ display: open ? 'flex' : 'none', alignItems: 'center', gap: 8 }}>
          <button disabled={selected.size === 0} onClick={onFolderSelected} title="Put the selected regions in a new folder, e.g. one per character. A group you only partly select is split, so the same color can be in several folders. You can also drag a group or region onto a folder. Folders become outer folders in a layered PSD.">New folder</button>
          <span style={{ fontSize: 11, opacity: 0.6 }}>{folders.length} folder{folders.length === 1 ? '' : 's'}</span>
        </div>
        <div ref={listRef} style={{ maxHeight: '75vh', overflowY: 'auto', display: open ? 'grid' : 'none', gap: 2, border: '1px solid #444', borderRadius: 6, padding: 4 }}>
          {folders.map((f, fi) => <FolderBlock key={'F' + fi} folder={f} fi={fi} />)}
          {groups.map((g, gi) => (folderOf(folders, g[0]) === -1 ? <GroupBlock key={'g' + g[0]} g={g} gi={gi} depth={0} /> : null))}
          <div onDragOver={dropUngrouped.onDragOver} onDragLeave={dropUngrouped.onDragLeave} onDrop={dropUngrouped.onDrop} style={{ borderRadius: 4, ...dropUngrouped.style }}>
            <div style={headerStyle}>
              <Disclosure open={!collapsed.has('ungrouped')} onToggle={() => toggle('ungrouped')} title={collapsed.has('ungrouped') ? 'Show ungrouped regions' : 'Hide ungrouped regions'} />
              <span>Ungrouped ({ungrouped.length})</span>
              <button disabled={selected.size < 2} onClick={onGroupSelected} title="Group the selected regions (Ctrl+G). Ctrl/Shift-click regions to select several.">Group</button>
              <button disabled={selected.size < 2} onClick={onMerge} title="Fuse the selected regions into one region (Ctrl+M)">Merge</button>
            </div>
            <div style={{ padding: '0 6px', fontSize: 11, opacity: 0.6, fontWeight: 400 }}>Ctrl+G group · Ctrl+M merge</div>
            {!collapsed.has('ungrouped') && ungrouped.map((id) => <RegionRow key={id} id={id} indent={false} />)}
          </div>
        </div>
      </div>
    </PanelCtx.Provider>
  )
}
