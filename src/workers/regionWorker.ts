import { computeRegions } from '../core/computeRegions'
import type { Stroke } from '../core/strokes'

export interface RegionRequest {
  id: number
  rgba: Uint8ClampedArray
  width: number
  height: number
  threshold: number
  gap: number
  underLinePx: number
  minArea: number
  strokes: Stroke[]
}
export interface RegionResponse {
  id: number
  extended: Int32Array
  count: number
}

self.onmessage = (e: MessageEvent<RegionRequest>) => {
  const { id, rgba, width, height, threshold, gap, underLinePx, minArea, strokes } = e.data
  const { extended, count } = computeRegions(rgba, width, height, threshold, gap, underLinePx, minArea, strokes)
  const res: RegionResponse = { id, extended, count }
  ;(self as unknown as Worker).postMessage(res, [extended.buffer])
}
