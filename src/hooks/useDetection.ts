import { useState } from 'react'
import type { Stroke } from '../core/strokes'

/** What Save project keeps of these settings. */
export interface DetectionSettings {
  threshold: number
  gap: number
  minArea: number
  brush: number
}

/** How regions are found in the line art (threshold, gap closing, minimum area) and the scribble tool that closes gaps. */
export function useDetection() {
  const [threshold, setThreshold] = useState(160)
  const [gap, setGap] = useState(0)
  const [minArea, setMinArea] = useState(0)
  const [strokes, setStrokes] = useState<Stroke[]>([]) // scribbles that close gaps in the line art
  const [scribbleOn, setScribbleOn] = useState(false)
  const [brush, setBrush] = useState(6)
  return {
    threshold, setThreshold, gap, setGap, minArea, setMinArea,
    strokes, setStrokes, scribbleOn, setScribbleOn, brush, setBrush,
    snapshot: (): DetectionSettings => ({ threshold, gap, minArea, brush }),
    restore: (s: DetectionSettings, saved: Stroke[]) => {
      setThreshold(s.threshold)
      setGap(s.gap)
      setMinArea(s.minArea)
      setBrush(s.brush)
      setStrokes(saved)
    },
  }
}

export type Detection = ReturnType<typeof useDetection>
