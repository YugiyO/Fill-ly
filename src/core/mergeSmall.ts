import { extendLabels } from './extendLabels'

/**
 * Remove regions smaller than `minArea` px by merging them into a neighboring
 * region, then extend all labels `px` under the lines. Ids are compacted to 1..count.
 * (A tiny region joins whichever neighbor's fill reaches it first.)
 */
export function mergeSmallAndExtend(
  labels: Int32Array,
  count: number,
  width: number,
  height: number,
  minArea: number,
  px: number,
): { extended: Int32Array; count: number } {
  if (minArea <= 0) return { extended: extendLabels(labels, width, height, px), count }

  const area = new Int32Array(count + 1)
  for (let i = 0; i < labels.length; i++) area[labels[i]]++

  const keep = new Int32Array(count + 1) // old id -> new compact id (0 = merged away)
  let newCount = 0
  for (let id = 1; id <= count; id++) if (area[id] >= minArea) keep[id] = ++newCount

  const tiny = new Uint8Array(labels.length)
  const base = new Int32Array(labels.length)
  for (let i = 0; i < labels.length; i++) {
    const l = labels[i]
    if (l > 0 && keep[l] === 0) tiny[i] = 1
    else base[i] = keep[l]
  }
  if (newCount === 0) return { extended: base, count: 0 }

  const ext = extendLabels(base, width, height, px)
  // Phase B: flood the leftover tiny-region pixels from neighboring filled pixels.
  let changed = true
  while (changed) {
    changed = false
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        if (!tiny[i] || ext[i] !== 0) continue
        let l = 0
        if (x > 0 && ext[i - 1]) l = ext[i - 1]
        else if (x < width - 1 && ext[i + 1]) l = ext[i + 1]
        else if (y > 0 && ext[i - width]) l = ext[i - width]
        else if (y < height - 1 && ext[i + width]) l = ext[i + width]
        if (l) { ext[i] = l; changed = true }
      }
    }
  }
  return { extended: ext, count: newCount }
}
