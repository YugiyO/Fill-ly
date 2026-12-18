import { Fragment } from 'react'
import { ColorChip } from './small'
import { usePanel } from './PanelContext'

/** One region of the list (draggable; dropping another region on it groups the two). A merged region can list its parts. */
export function RegionRow({ id, indent }: { id: number; indent: boolean }) {
  const p = usePanel()
  const parts = p.merged.get(id)
  const isSelected = p.selected.has(id)
  const pair = indent ? undefined : p.drag.dropRegion('row' + id, (d) => p.onPair(d, id))
  return (
    <Fragment>
      <div
        data-region={id}
        {...p.drag.dragRegion(id)}
        onDragOver={pair?.onDragOver}
        onDragLeave={pair?.onDragLeave}
        onDrop={pair?.onDrop}
        onClick={(e) => (e.shiftKey ? p.onSelectRange(id) : p.onSelect([id], e.ctrlKey || e.metaKey))}
        style={{
          display: 'flex', gap: 8, alignItems: 'center', padding: '2px 6px', marginLeft: indent ? 18 : 0,
          cursor: 'grab', borderRadius: 4, background: isSelected ? 'rgba(76,141,255,0.3)' : 'transparent',
          ...pair?.style,
        }}
      >
        <input type="checkbox" checked={isSelected} onClick={(e) => e.stopPropagation()} onChange={() => p.onSelect([id], true)} />
        <ColorChip color={p.colors[id] ?? null} />
        <span style={{ minWidth: 40 }}>#{id}</span>
        {parts && (
          <button
            style={{ fontSize: 12, padding: '0 6px' }}
            onClick={(e) => { e.stopPropagation(); p.onToggleMerge(id) }}
            title="Show or hide the regions this one is merged from"
          >
            {p.expandedMerges.has(id) ? '▾' : '▸'} {parts.length}
          </button>
        )}
        <span style={{ opacity: 0.6, fontSize: 12 }}>{Math.round(p.stats.area[id])} px</span>
        {parts && (
          <button
            style={{ marginLeft: 'auto', fontSize: 12 }}
            onClick={(e) => { e.stopPropagation(); p.onUnmerge(id) }}
            title={`Merged from ${parts.length} regions. Click to split it all back.`}
          >
            Unmerge
          </button>
        )}
      </div>
      {parts && p.expandedMerges.has(id) &&
        parts.map((part) => (
          <div
            key={part}
            onClick={() => p.onPreviewPart(part)}
            title="Click to show where this part is"
            style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '1px 6px', marginLeft: (indent ? 18 : 0) + 24, fontSize: 12, cursor: 'pointer', borderRadius: 4, opacity: 0.9, background: p.previewPart === part ? 'rgba(255,0,160,0.3)' : 'transparent' }}
          >
            <span style={{ minWidth: 40 }}>#{part}</span>
            <span style={{ opacity: 0.7 }}>{Math.round(p.partArea[part])} px</span>
            <button style={{ marginLeft: 'auto', fontSize: 11 }} onClick={(e) => { e.stopPropagation(); p.onSplitOut(id, part) }} title="Take this part out of the merged region">Split out</button>
          </div>
        ))}
    </Fragment>
  )
}
