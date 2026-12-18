import type { Folder } from './doc'

/** The reference (id) each region takes its colors from: its folder's reference, else `fallback`. Index 0 is unused. */
export function regionReferences(folders: readonly Folder[], count: number, fallback: number): Int32Array {
  const out = new Int32Array(count + 1).fill(fallback)
  for (const f of folders) {
    if (f.reference == null) continue
    for (const id of f.ids) if (id >= 1 && id <= count) out[id] = f.reference
  }
  return out
}
