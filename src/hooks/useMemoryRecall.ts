import { useEffect, useRef } from 'react'
import type { MemoryExamples } from '../core/memory'
import type { RecallRequest, RecallResponse } from '../workers/memoryWorker'

export type Recalled = Map<number, { color: number; sim: number }>

/** recall(memory, regions, ...): the remembered color (and how similar it was) per target region, computed in a Web Worker. */
export function useMemoryRecall() {
  const worker = useRef<Worker | null>(null)
  const jobs = useRef(new Map<number, { resolve: (r: Recalled) => void; reject: (e: Error) => void }>())
  const nextId = useRef(0)

  useEffect(() => () => worker.current?.terminate(), [])

  const getWorker = () => {
    if (worker.current) return worker.current
    const w = new Worker(new URL('../workers/memoryWorker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<RecallResponse>) => {
      const m = e.data
      const job = jobs.current.get(m.id)
      jobs.current.delete(m.id)
      if (!job) return
      if (m.type === 'done') job.resolve(new Map(m.found.map(([t, color, sim]) => [t, { color, sim }])))
      else job.reject(new Error(m.message))
    }
    w.onerror = (e) => {
      // The worker itself failed: fail every waiting job and allow a retry with a fresh worker.
      for (const job of jobs.current.values()) job.reject(new Error(e.message || 'The memory worker failed to start.'))
      jobs.current.clear()
      worker.current?.terminate()
      worker.current = null
    }
    worker.current = w
    return w
  }

  return (mem: MemoryExamples, region: { data: Float32Array; has: Uint8Array }, dim: number, count: number, targets: number[], minSim: number) =>
    new Promise<Recalled>((resolve, reject) => {
      const id = ++nextId.current
      jobs.current.set(id, { resolve, reject })
      const req: RecallRequest = { id, mem, region, dim, count, targets, minSim }
      getWorker().postMessage(req) // copied, not transferred: the caller keeps using these arrays
    })
}
