import * as ops from '../../core/docOps'
import type { RegionStats } from '../../core/regionStats'
import type { Editor } from '../../hooks/useEditor'
import type { DocumentState } from '../../hooks/useDocument'
import type { Reference } from '../../hooks/useReferences'
import { RegionPanel } from '../RegionPanel'
import { UnfillablePanel } from '../UnfillablePanel'

interface Props {
  stats: RegionStats
  /** Colors as shown (manual + suggestions). */
  shown: ops.Shown
  document: DocumentState
  editor: Editor
  references: Reference[]
  partArea: ArrayLike<number>
}

/** Left column: the region list (groups, folders, merges) and the unfillable regions. */
export function RegionsColumn({ stats, shown, document, editor, references, partArea }: Props) {
  const { doc, commit, change } = document
  const { groups, groupNames, folders, merges, deleted } = doc
  const { selected, dragSet } = editor
  return (
    <div style={{ display: 'grid', gap: 12, minWidth: 0 }}>
      <RegionPanel
        stats={stats}
        colors={shown}
        groups={groups}
        groupNames={groupNames}
        onRename={(rep, name) => commit({ ...doc, groupNames: { ...groupNames, [rep]: name } })}
        folders={folders}
        references={references}
        onFolderReference={(i, id) => change(ops.setFolderReference(doc, i, id))}
        onFolderSelected={() => change(ops.folderFromSelection(doc, selected))}
        onRenameFolder={(i, name) => commit({ ...doc, folders: folders.map((f, j) => (j === i ? { ...f, name } : f)) })}
        onAddToFolder={(i, ids) => change(ops.addToFolder(doc, i, ids))}
        onMoveFolder={(from, to) => change(ops.moveFolder(doc, from, to))}
        onRemoveFolder={(i) => commit({ ...doc, folders: folders.filter((_, j) => j !== i) })}
        selected={selected}
        onSelect={editor.panelSelect}
        onMove={(dragged, gi) => commit(ops.moveToGroup(doc, shown, dragSet(dragged), gi))}
        onPair={(dragged, target) => change(ops.pairRegions(doc, shown, dragSet(dragged), target))}
        onUngroup={(gi) => commit({ ...doc, groups: groups.filter((_, i) => i !== gi) })}
        onGroupSelected={editor.groupSelected}
        onMerge={editor.mergeSelected}
        onUnmerge={editor.unmerge}
        merged={new Map(merges.map((g) => [g[0], g]))}
        partArea={partArea}
        onSplitOut={(rep, part) => change(ops.splitOut(doc, shown, rep, part))}
        previewPart={editor.previewPart}
        onPreviewPart={editor.togglePreviewPart}
      />
      <UnfillablePanel
        ids={[...deleted].filter((id) => id >= 1 && id <= stats.count && !ops.awayOf(merges).has(id)).sort((a, b) => a - b)}
        onDelete={editor.makeUnfillable}
        onRestoreAll={() => commit({ ...doc, deleted: new Set() })}
      />
    </div>
  )
}
