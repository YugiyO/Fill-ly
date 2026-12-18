/**
 * Grow region labels into line pixels (label 0) by `px` pixels so fills sit
 * under the lines and leave no white halos. Computed once per label map;
 * recoloring afterwards is only a table lookup.
 */
export function extendLabels(labels: Int32Array, width: number, height: number, px: number): Int32Array {
  let cur = labels.slice()
  for (let pass = 0; pass < px; pass++) {
    const next = cur.slice()
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        if (cur[i] !== 0) continue
        let l = 0
        if (x > 0 && cur[i - 1] !== 0) l = cur[i - 1]
        else if (x < width - 1 && cur[i + 1] !== 0) l = cur[i + 1]
        else if (y > 0 && cur[i - width] !== 0) l = cur[i - width]
        else if (y < height - 1 && cur[i + width] !== 0) l = cur[i + width]
        next[i] = l
      }
    }
    cur = next
  }
  return cur
}
