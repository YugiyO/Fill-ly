import { useEffect, useRef } from 'react'
import { toSquare } from '../core/squareImage'
import type { DenseRequest, DenseResponse } from '../workers/denseWorker'

export type Features = { data: Float32Array; dim: number }

/** featuresOf(image): DINOv3 patch features, computed in a Web Worker and cached per image. */
export function useDenseFeatures(onProgress: (text: string) => void) {
  const worker = useRef<Worker | null>(null)
  const jobs = useRef(new Map<number, { resolve: (f: Features) => void; reject: (e: Error) => void }>())
  const nextId = useRef(0)
  const cache = useRef(new WeakMap<ImageData, Features>())

  useEffect(() => () => worker.current?.terminate(), [])

  const getWorker = () => {
    if (worker.current) return worker.current
    const w = new Worker(new URL('../workers/denseWorker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<DenseResponse>) => {
      const m = e.data
      if (m.type === 'progress') { onProgress(`Downloading model... ${Math.round(m.percent)}%`); return }
      const job = jobs.current.get(m.id)
      jobs.current.delete(m.id)
      if (m.type === 'done') job?.resolve({ data: m.data, dim: m.dim })
      else job?.reject(new Error(m.message))
    }
    w.onerror = (e) => {
      // The worker itself failed (e.g. could not start): fail every waiting job and allow a retry.
      for (const job of jobs.current.values()) job.reject(new Error(e.message || 'The AI worker failed to start.'))
      jobs.current.clear()
      worker.current?.terminate()
      worker.current = null
    }
    worker.current = w
    return w
  }

  return async (img: ImageData): Promise<Features> => {
    const cached = cache.current.get(img)
    if (cached) return cached
    const rgba = toSquare(img, 'white').data
    const f = await new Promise<Features>((resolve, reject) => {
      const id = ++nextId.current
      jobs.current.set(id, { resolve, reject })
      const req: DenseRequest = { id, rgba }
      getWorker().postMessage(req, [rgba.buffer])
    })
    cache.current.set(img, f)
    return f
  }
}
