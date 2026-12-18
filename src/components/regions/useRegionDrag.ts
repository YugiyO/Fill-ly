import { useRef, useState } from 'react'
import type { DragEvent } from 'react'

interface Options {
  groups: number[][]
  /** The selected regions: dragging one of them to a folder takes all of them. */
  selected: ReadonlySet<number>
  onMoveFolder: (from: number, to: number) => void
  onAddToFolder: (folder: number, ids: number[]) => void
}

/**
 * Drag and drop for the region list: dragging a region, a group header or a folder header, and the
 * drop targets they land on. `over` is the target under the pointer (for the highlight).
 */
export function useRegionDrag({ groups, selected, onMoveFolder, onAddToFolder }: Options) {
  const region = useRef<number | null>(null)
  const folder = useRef<number | null>(null) // index of the folder being dragged
  const group = useRef<number | null>(null) // index of the group whose header is being dragged
  const [over, setOver] = useState<string | null>(null)

  const end = () => { region.current = null; folder.current = null; group.current = null; setOver(null) }
  // The drag may start in another panel (e.g. Unfillable), so fall back to the drag payload.
  const draggedRegion = (e: DragEvent) => region.current ?? (Number(e.dataTransfer.getData('text/plain')) || null)
  const consume = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); setOver(null) }

  return {
    /** Props that make an element a drag source. */
    dragRegion: (id: number) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => { region.current = id; e.dataTransfer.setData('text/plain', String(id)) },
      onDragEnd: end,
    }),
    dragGroup: (gi: number) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => { group.current = gi; e.dataTransfer.setData('text/plain', 'group:' + gi) },
      onDragEnd: end,
    }),
    dragFolder: (fi: number) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => { folder.current = fi; e.dataTransfer.setData('text/plain', 'folder:' + fi) },
      onDragEnd: end,
    }),
    /** Props that make an element a drop target highlighted as `key`; `action` gets the dragged region. */
    dropRegion: (key: string, action: (dragged: number) => void) => ({
      onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(key) },
      onDragLeave: () => setOver((o) => (o === key ? null : o)),
      onDrop: (e: DragEvent) => {
        consume(e)
        const dragged = draggedRegion(e)
        if (dragged !== null) action(dragged)
        region.current = null
      },
      style: over === key ? { outline: '2px solid #4c8dff' } : {},
    }),
    /** A folder accepts another folder (reorder), a group, or a region. */
    dropOnFolder: (fi: number) => ({
      onDragOver: (e: DragEvent) => { e.preventDefault(); setOver('f' + fi) },
      onDragLeave: () => setOver((o) => (o === 'f' + fi ? null : o)),
      onDrop: (e: DragEvent) => {
        consume(e)
        if (folder.current !== null) onMoveFolder(folder.current, fi)
        else if (group.current !== null) onAddToFolder(fi, groups[group.current] ?? [])
        else {
          const dragged = draggedRegion(e)
          if (dragged !== null) onAddToFolder(fi, selected.has(dragged) ? [...selected] : [dragged])
        }
        end()
      },
      style: over === 'f' + fi ? { outline: '2px solid #4c8dff' } : {},
    }),
  }
}

export type RegionDrag = ReturnType<typeof useRegionDrag>
