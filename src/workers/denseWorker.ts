import { denseFeatures, loadDenseModel, type DenseModel } from '../core/denseModel'

export interface DenseRequest { id: number; rgba: Uint8ClampedArray }
export type DenseResponse =
  | { type: 'progress'; percent: number }
  | { type: 'done'; id: number; data: Float32Array; dim: number }
  | { type: 'error'; id: number; message: string }

let model: Promise<DenseModel> | null = null
const post = (m: DenseResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer)

self.onmessage = async (e: MessageEvent<DenseRequest>) => {
  const { id, rgba } = e.data
  try {
    model ??= loadDenseModel((percent) => post({ type: 'progress', percent }))
    const { data, dim } = await denseFeatures(await model, rgba)
    post({ type: 'done', id, data, dim }, [data.buffer])
  } catch (err) {
    model = null // allow a retry (e.g. after a network error)
    post({ type: 'error', id, message: err instanceof Error ? err.message : String(err) })
  }
}
