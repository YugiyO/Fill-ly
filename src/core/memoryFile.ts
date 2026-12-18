import { emptyMemory, rememberRegions, sourcesOf, Source, type MemoryExamples } from './memory'

/** A memory saved as a file, to move it between browsers or keep it as training data. Vectors are base64 float32. */
interface MemoryFile {
  app: 'lineart-colorizer-memory'
  version: 1
  dim: number
  colors: number[]
  sources: number[]
  vecs: string
}

const toBase64 = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

export const serializeMemory = (mem: MemoryExamples): string => {
  const file: MemoryFile = {
    app: 'lineart-colorizer-memory',
    version: 1,
    dim: mem.dim,
    colors: [...mem.colors],
    sources: [...sourcesOf(mem)],
    vecs: toBase64(new Uint8Array(mem.vecs.buffer, mem.vecs.byteOffset, mem.vecs.byteLength)),
  }
  return JSON.stringify(file)
}

/** Parse a memory file; throws an Error with a readable message. */
export function parseMemory(text: string): MemoryExamples {
  let f: MemoryFile
  try { f = JSON.parse(text) } catch { throw new Error('This file is not valid JSON.') }
  if (!f || f.app !== 'lineart-colorizer-memory') throw new Error('This is not a Lineart Colorizer memory file.')
  if (f.version !== 1) throw new Error(`Unsupported memory file version: ${String(f.version)}.`)
  const n = Array.isArray(f.colors) ? f.colors.length : -1
  if (!Number.isInteger(f.dim) || f.dim < 1 || n < 0 || !Array.isArray(f.sources) || f.sources.length !== n || typeof f.vecs !== 'string')
    throw new Error('The memory file is incomplete.')
  let bytes: Uint8Array
  try { bytes = fromBase64(f.vecs) } catch { throw new Error('The memory file is damaged.') }
  if (bytes.length !== n * f.dim * 4) throw new Error('The memory file is damaged (wrong size).')
  const vecs = new Float32Array(bytes.buffer, bytes.byteOffset, n * f.dim)
  const sources = Uint8Array.from(f.sources, (s) => (s === Source.Accepted || s === Source.Corrected ? s : Source.Manual))
  return { dim: f.dim, vecs, colors: Int32Array.from(f.colors), sources }
}

/**
 * Add the examples of `incoming` to `mem` with the usual rules (near-duplicates skipped, corrections kept
 * over contradicted accepts, cap). Throws when the two come from different models (different vector size).
 */
export function mergeMemory(mem: MemoryExamples, incoming: MemoryExamples): { memory: MemoryExamples; added: number } {
  if (mem.colors.length > 0 && mem.dim !== incoming.dim)
    throw new Error(`These examples use a different model (vector size ${incoming.dim}, yours ${mem.dim}), so they cannot be mixed.`)
  const n = incoming.colors.length
  const region = { data: incoming.vecs, has: new Uint8Array(n).fill(1) } // example i is "region" i
  const src = sourcesOf(incoming)
  let out = mem.colors.length === 0 ? emptyMemory(incoming.dim) : mem
  let added = 0
  for (const source of [Source.Corrected, Source.Accepted, Source.Manual]) {
    const seeds = new Map<number, number>()
    for (let i = 0; i < n; i++) if (src[i] === source) seeds.set(i, incoming.colors[i])
    if (seeds.size === 0) continue
    const r = rememberRegions(out, region, incoming.dim, seeds, source)
    out = r.memory
    added += r.added
  }
  return { memory: out, added }
}
