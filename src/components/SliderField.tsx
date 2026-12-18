import { useState } from 'react'

interface Props {
  label: string
  value: number
  min: number
  max: number
  unit?: string
  onChange: (value: number) => void
}

/** A slider whose value can also be typed. Typed values are clamped to the range on Enter / blur. */
export function SliderField({ label, value, min, max, unit, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null) // text being typed, null when not editing

  const commit = () => {
    if (draft !== null) {
      const n = Math.round(Number(draft))
      if (draft.trim() !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)))
    }
    setDraft(null)
  }

  return (
    <div style={{ display: 'grid', gap: 2 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ flex: 1, whiteSpace: 'nowrap' }}>{label}</span>
        <input
          type="number"
          min={min}
          max={max}
          step={1}
          value={draft ?? String(value)}
          aria-label={label}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') { setDraft(null); e.currentTarget.blur() }
          }}
          style={{ width: 64 }}
        />
        {unit && <span style={{ opacity: 0.7 }}>{unit}</span>}
      </div>
      <input type="range" aria-label={`${label} slider`} min={min} max={max} value={value} onChange={(e) => { setDraft(null); onChange(+e.target.value) }} />
    </div>
  )
}
