import { useState } from 'react'
import { RegionRow } from './RegionRow'
import { ColorChip, Disclosure, EditableName } from './small'
import { headerStyle, muted } from '../styles'
import { usePanel } from './PanelContext'

/** One group as an expandable folder of its regions; `depth` 1 = shown inside a user folder. */
export function GroupBlock({ g, gi, depth }: { g: number[]; gi: number; depth: number }) {
  const p = usePanel()
  const [renaming, setRenaming] = useState(false)
  const key = 'g' + g[0]
  const closed = p.collapsed.has(key)
  const drop = p.drag.dropRegion('g' + gi, (d) => p.onMove(d, gi))
  return (
    <div onDragOver={drop.onDragOver} onDragLeave={drop.onDragLeave} onDrop={drop.onDrop} style={{ borderRadius: 4, marginLeft: depth * 16, ...drop.style }}>
      <div
        {...p.drag.dragGroup(gi)}
        onClick={(e) => p.onSelect(g, e.ctrlKey || e.shiftKey || e.metaKey)}
        style={{ ...headerStyle, cursor: 'pointer' }}
      >
        <Disclosure open={!closed} onToggle={() => p.onToggleCollapsed(key)} title={closed ? 'Show the regions of this group' : 'Hide the regions of this group'} />
        <EditableName
          editing={renaming}
          value={p.groupNames[g[0]] ?? ''}
          placeholder={`Group ${gi + 1}`}
          hint="The name becomes the folder name in a layered PSD."
          onStart={() => setRenaming(true)}
          onSave={(name) => { p.onRename(g[0], name); setRenaming(false) }}
          onCancel={() => setRenaming(false)}
        />
        <ColorChip color={p.colors[g[0]] ?? null} />
        <span style={muted()}>{g.length} regions</span>
        <button style={{ marginLeft: 'auto', flex: 'none' }} onClick={(e) => { e.stopPropagation(); p.onUngroup(gi) }} title="Dissolve this group (regions keep their colors)">
          Ungroup
        </button>
      </div>
      {!closed && [...g].sort((a, b) => a - b).map((id) => <RegionRow key={id} id={id} indent />)}
    </div>
  )
}
