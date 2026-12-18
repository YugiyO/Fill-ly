import { useState } from 'react'
import type { Folder } from '../../core/doc'
import { GroupBlock } from './GroupBlock'
import { RegionRow } from './RegionRow'
import { Disclosure, EditableName } from './small'
import { headerStyle, muted } from '../styles'
import { folderOf, usePanel } from './PanelContext'

/** A user folder (e.g. one character): its groups and loose regions. Drag it onto another folder to reorder. */
export function FolderBlock({ folder, fi }: { folder: Folder; fi: number }) {
  const p = usePanel()
  const [renaming, setRenaming] = useState(false)
  const key = 'F' + fi
  const closed = p.collapsed.has(key)
  const drop = p.drag.dropOnFolder(fi)
  const looseIds = folder.ids
    .filter((id) => !p.grouped.has(id) && id >= 1 && id <= p.stats.count && p.stats.area[id] > 0)
    .sort((a, b) => a - b)
  return (
    <div onDragOver={drop.onDragOver} onDragLeave={drop.onDragLeave} onDrop={drop.onDrop} style={{ borderRadius: 4, ...drop.style }}>
      <div {...p.drag.dragFolder(fi)} title="Drag onto another folder to reorder" style={{ ...headerStyle, cursor: 'grab' }}>
        <Disclosure open={!closed} onToggle={() => p.onToggleCollapsed(key)} title={closed ? 'Show the contents of this folder' : 'Hide the contents of this folder'} />
        <EditableName
          editing={renaming}
          value={folder.name}
          placeholder={`Folder ${fi + 1}`}
          hint="The name becomes the outer folder name in a layered PSD."
          onStart={() => setRenaming(true)}
          onSave={(name) => { p.onRenameFolder(fi, name); setRenaming(false) }}
          onCancel={() => setRenaming(false)}
        />
        <span style={muted()}>{folder.ids.length} regions</span>
        {(
          <select
            value={folder.reference ?? ''}
            onChange={(e) => p.onFolderReference(fi, e.target.value === '' ? null : Number(e.target.value))}
            title={p.references.length > 1 ? "Which reference image AI suggest uses for the regions in this folder (e.g. this character's)." : "Which reference AI suggest uses for this folder. Add another reference image (References > Choose File) to choose per folder."}
            style={{ fontSize: 12, maxWidth: 110 }}
          >
            <option value="">Default reference</option>
            {p.references.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
        <button style={{ marginLeft: 'auto', fontSize: 12 }} onClick={() => p.onSelect(folder.ids, false)} title="Select every region in this folder">Select</button>
        <button style={{ fontSize: 12 }} onClick={() => p.onRemoveFolder(fi)} title="Remove this folder (regions and groups stay)">Remove</button>
      </div>
      {!closed && (
        <div style={{ marginLeft: 16, display: 'grid', gap: 2 }}>
          {p.groups.map((g, gi) => (folderOf(p.folders, g[0]) === fi ? <GroupBlock key={'g' + g[0]} g={g} gi={gi} depth={0} /> : null))}
          {looseIds.map((id) => <RegionRow key={id} id={id} indent={false} />)}
        </div>
      )}
    </div>
  )
}

