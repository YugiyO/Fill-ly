import type { ColorTable } from '../../core/fillLayer'
import type { RegionStats } from '../../core/regionStats'
import type { Detection } from '../../hooks/useDetection'
import type { DocumentState } from '../../hooks/useDocument'
import type { Editor } from '../../hooks/useEditor'
import type { RegionMap } from '../../hooks/useRegions'
import { CanvasView } from '../CanvasView'

interface Props {
  lineArt: ImageData | null
  regions: RegionMap | null
  /** Region map with merges applied and deleted regions removed. */
  effective: Int32Array | null
  stats: RegionStats | null
  shown: ColorTable
  document: DocumentState
  editor: Editor
  detection: Detection
  showAll: boolean
  showNumbers: boolean
  onLoadFile: (file: File) => void
}

/** Middle column: the line art picker and the canvas, with Undo / Redo in its toolbar. */
export function CanvasColumn({ lineArt, regions, effective, stats, shown, document, editor, detection, showAll, showNumbers, onLoadFile }: Props) {
  const historyButton = (label: string, keys: string, disabled: boolean, onClick: () => void) => (
    <div style={{ display: 'grid', gap: 2, justifyItems: 'center' }}>
      <button disabled={disabled} onClick={onClick} title={keys}>{label}</button>
      <span style={{ fontSize: 11, opacity: 0.6 }}>{keys}</span>
    </div>
  )
  return (
    <div style={{ display: 'grid', gap: 12, minWidth: 0 }}>
      <label>Line art <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && onLoadFile(e.target.files[0])} /></label>
      {lineArt && regions ? (
        <CanvasView
          lineArt={lineArt}
          rawExtended={regions.extended}
          extended={effective ?? regions.extended}
          colors={shown}
          groups={document.doc.groups}
          selected={editor.selected}
          highlightPart={editor.previewPart}
          showAll={showAll}
          numbers={showNumbers ? stats : null}
          bounds={stats?.bounds}
          onSelect={editor.selectRegion}
          scribble={detection.scribbleOn}
          brush={detection.brush}
          strokes={detection.strokes}
          onStroke={(s) => detection.setStrokes((all) => [...all, s])}
          toolbarExtra={<>{historyButton('Undo', 'Ctrl+Z', !document.canUndo, document.undo)}{historyButton('Redo', 'Ctrl+Shift+Z', !document.canRedo, document.redo)}</>}
        />
      ) : (
        <p>Load line art (dark lines on white or transparent), then click a region and pick a color.</p>
      )}
    </div>
  )
}
