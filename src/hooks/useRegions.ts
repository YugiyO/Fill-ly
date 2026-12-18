import { useEffect, useRef, useState } from 'react'
import type { Stroke } from '../core/strokes'
import type { RegionRequest, RegionResponse } from '../workers/regionWorker'

export interface RegionMap {
  extended: Int32Array
  count: number
}

/** Fills extend this far under the lines so no white halo shows. */
export const UNDER_LINE_PX = 3

export interface RegionSettings {
  threshold: number
  gap: number
  minArea: number
  strokes: Stroke[]
}

/**
 * Finds the closed regions of the line art in a Web Worker whenever the art or a setting changes.
 * Stale responses (older request id) are dropped.
 */
export function useRegions(lineArt: ImageData | null, { threshold, gap, minArea, strokes }: RegionSettings) {
  const [regions, setRegions] = useState<RegionMap | null>(null)
  const [busy, setBusy] = useState(false)
  const worker = useRef<Worker | null>(null)
  const reqId = useRef(0)

  useEffect(() => {
    const w = new Worker(new URL('../workers/regionWorker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<RegionResponse>) => {
      if (e.data.id !== reqId.current) return
      setRegions({ extended: e.data.extended, count: e.data.count })
      setBusy(false)
    }
    worker.current = w
    return () => w.terminate()
  }, [])

  useEffect(() => {
    if (!lineArt || !worker.current) return
    const id = ++reqId.current
    const { width, height, data } = lineArt
    const req: RegionRequest = { id, rgba: data.slice(), width, height, threshold, gap, underLinePx: UNDER_LINE_PX, minArea, strokes }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBusy(true)
    worker.current.postMessage(req, [req.rgba.buffer])
  }, [lineArt, threshold, gap, minArea, strokes])

  return { regions, busy, clear: () => setRegions(null) }
}
