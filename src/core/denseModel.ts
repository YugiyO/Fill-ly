import { AutoModel, Tensor, env } from '@huggingface/transformers'
import { DEFAULT_GEO, type Geo } from './dense'

/** DINOv3 ViT-S/16 (quantized ONNX). Downloaded once from Hugging Face and cached by the browser. */
export const MODEL_ID = 'onnx-community/dinov3-vits16-pretrain-lvd1689m-ONNX'

// Minimal shape of the loaded model: a callable taking { pixel_values }.
export type DenseModel = (inputs: { pixel_values: Tensor }) => Promise<{ last_hidden_state: Tensor }>

export async function loadDenseModel(onProgress?: (percent: number) => void): Promise<DenseModel> {
  env.allowLocalModels = false
  const model = await AutoModel.from_pretrained(MODEL_ID, {
    dtype: 'q8',
    progress_callback: (e: { status?: string; progress?: number }) => {
      if (e.status === 'progress' && typeof e.progress === 'number') onProgress?.(e.progress)
    },
  })
  return model as unknown as DenseModel
}

const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]

/**
 * Patch features of a size x size RGBA image (already letterboxed on white).
 * Returns grid*grid L2-normalized vectors (row-major) and their dimension.
 */
export async function denseFeatures(model: DenseModel, rgba: Uint8ClampedArray | Uint8Array, geo: Geo = DEFAULT_GEO) {
  const n = geo.size
  const chw = new Float32Array(3 * n * n)
  for (let i = 0; i < n * n; i++) {
    for (let c = 0; c < 3; c++) chw[c * n * n + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c]
  }
  const out = await model({ pixel_values: new Tensor('float32', chw, [1, 3, n, n]) })
  const h = out.last_hidden_state
  const tokens = h.dims[1], dim = h.dims[2]
  const patches = geo.grid * geo.grid
  const all = h.data as Float32Array
  const data = all.slice((tokens - patches) * dim) // drop the class + register tokens in front
  for (let p = 0; p < patches; p++) {
    let norm = 0
    for (let d = 0; d < dim; d++) norm += data[p * dim + d] ** 2
    norm = Math.sqrt(norm) || 1
    for (let d = 0; d < dim; d++) data[p * dim + d] /= norm
  }
  return { data, dim }
}
