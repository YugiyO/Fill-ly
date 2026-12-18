import type { ReactNode } from 'react'
import { MAX_ZOOM, MIN_ZOOM } from './useZoom'

interface Props {
  zoom: number
  /** Display px per image px at zoom 1 (the whole image visible). */
  fit: number
  zoomTo: (zoom: number) => void
  /** Extra controls at the right end (e.g. Undo / Redo). */
  extra?: ReactNode
}

export function ZoomBar({ zoom, fit, zoomTo, extra }: Props) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ display: 'grid', gap: 2 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button onClick={() => zoomTo(zoom / 1.25)} disabled={zoom <= MIN_ZOOM} title="Zoom out">−</button>
          <span style={{ minWidth: 48, textAlign: 'center' }}>{Math.round(fit * zoom * 100)}%</span>
          <button onClick={() => zoomTo(zoom * 1.25)} disabled={zoom >= MAX_ZOOM} title="Zoom in">+</button>
          <button onClick={() => zoomTo(1)} title="Show the whole image">Fit</button>
          <button onClick={() => zoomTo(1 / fit)} title="Actual pixels">100%</button>
        </div>
        <span style={{ fontSize: 11, opacity: 0.6 }}>Ctrl+wheel to zoom</span>
      </div>
      {extra && <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>{extra}</div>}
    </div>
  )
}
