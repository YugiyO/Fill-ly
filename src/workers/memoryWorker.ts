import { recallDetailed, type MemoryExamples } from '../core/memory'

export interface RecallRequest {
  id: number
  mem: MemoryExamples
  region: { data: Float32Array; has: Uint8Array }
  dim: number
  count: number
  targets: number[]
  minSim: number
}
export type RecallResponse =
  | { id: number; type: 'done'; found: [region: number, color: number, sim: number][] }
  | { id: number; type: 'error'; message: string }

// Recalling compares every target region with every remembered example: seconds on a full memory, so it runs here.
self.onmessage = (e: MessageEvent<RecallRequest>) => {
  const { id, mem, region, dim, count, targets, minSim } = e.data
  let res: RecallResponse
  try {
    const found = recallDetailed(mem, region, dim, count, targets, minSim)
    res = { id, type: 'done', found: [...found].map(([t, r]) => [t, r.color, r.sim]) }
  } catch (err) {
    res = { id, type: 'error', message: err instanceof Error ? err.message : String(err) }
  }
  ;(self as unknown as Worker).postMessage(res)
}
