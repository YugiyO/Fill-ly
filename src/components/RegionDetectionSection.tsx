import { Section } from './Section'
import { SliderField } from './SliderField'

interface Props {
  showAll: boolean
  onShowAll: (v: boolean) => void
  showNumbers: boolean
  onShowNumbers: (v: boolean) => void
  threshold: number
  onThreshold: (v: number) => void
  gap: number
  onGap: (v: number) => void
  minArea: number
  onMinArea: (v: number) => void
  busy: boolean
  /** Number of regions found, or null when no line art is loaded. */
  regionCount: number | null
  selectedCount: number
}

/** How regions are found in the line art, and what the canvas shows. */
export function RegionDetectionSection(p: Props) {
  return (
    <Section title="Region detection">
      <label><input type="checkbox" checked={p.showAll} onChange={(e) => p.onShowAll(e.target.checked)} /> Show all regions</label>
      <label><input type="checkbox" checked={p.showNumbers} onChange={(e) => p.onShowNumbers(e.target.checked)} /> Show numbers</label>
      <SliderField label="Threshold" value={p.threshold} min={1} max={254} onChange={p.onThreshold} />
      <SliderField label="Gap closing" unit="px" value={p.gap} min={0} max={10} onChange={p.onGap} />
      <SliderField label="Min region area" unit="px" value={p.minArea} min={0} max={500} onChange={p.onMinArea} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 12, opacity: 0.8 }}>{p.busy ? 'Processing...' : p.regionCount !== null ? `${p.regionCount} regions` : 'No line art loaded'}</span>
        {p.selectedCount > 0 && <span style={{ fontSize: 18, fontWeight: 600 }}>{p.selectedCount} selected</span>}
      </div>
    </Section>
  )
}
