import type { Detection } from '../../hooks/useDetection'
import type { Editor } from '../../hooks/useEditor'
import type { Suggestions } from '../../hooks/useSuggestions'
import { ColoringSection } from '../ColoringSection'
import { RegionDetectionSection } from '../RegionDetectionSection'
import { ScribbleSection } from '../ScribbleSection'
import { SuggestControls } from '../SuggestControls'

interface Props {
  detection: Detection
  editor: Editor
  suggestions: Suggestions
  showAll: boolean
  onShowAll: (v: boolean) => void
  showNumbers: boolean
  onShowNumbers: (v: boolean) => void
  /** Processing state and region count for the detection status line (count is null without line art). */
  busy: boolean
  regionCount: number | null
  autoGroup: boolean
  onAutoGroup: (on: boolean) => void
  hasReference: boolean
}

/** Right-hand controls: region detection, scribble, coloring and suggestions. */
export function ControlsColumn({ detection: d, editor, suggestions: s, showAll, onShowAll, showNumbers, onShowNumbers, busy, regionCount, autoGroup, onAutoGroup, hasReference }: Props) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, minWidth: 0 }}>
      <strong>Controls</strong>
      <RegionDetectionSection
        showAll={showAll} onShowAll={onShowAll}
        showNumbers={showNumbers} onShowNumbers={onShowNumbers}
        threshold={d.threshold} onThreshold={d.setThreshold}
        gap={d.gap} onGap={d.setGap}
        minArea={d.minArea} onMinArea={d.setMinArea}
        busy={busy}
        regionCount={regionCount}
        selectedCount={editor.selected.size}
      />
      <ScribbleSection
        on={d.scribbleOn}
        onToggle={d.setScribbleOn}
        brush={d.brush}
        onBrush={d.setBrush}
        count={d.strokes.length}
        onUndo={() => d.setStrokes((all) => all.slice(0, -1))}
        onClear={() => d.setStrokes([])}
      />
      <ColoringSection
        colorRef={editor.colorRef}
        pickColor={editor.pickColor}
        onPickColor={editor.setPickColor}
        hasSelection={editor.selected.size > 0}
        clickToFill={editor.clickToFill}
        onClickToFill={editor.setClickToFill}
        autoGroup={autoGroup}
        onAutoGroup={onAutoGroup}
        onApply={() => editor.applyColor(editor.pickColor)}
        canFillAll={regionCount !== null}
        onFillAll={editor.fillAll}
      >
        <SuggestControls
          suggest={s.suggest}
          hasRegions={regionCount !== null}
          hasReference={hasReference}
          hasSuggestions={s.hasSuggestions}
          onAccept={s.accept}
          onReset={s.reset}
          minSim={s.minSim}
          onMinSim={s.setMinSim}
          selected={editor.selected}
          assignedIds={s.assignedIds}
        />
      </ColoringSection>
    </div>
  )
}
