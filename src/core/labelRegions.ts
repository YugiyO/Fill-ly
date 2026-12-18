export interface LabelResult {
  /** Region id per pixel. 0 = line pixel, 1..count = enclosed regions. */
  labels: Int32Array
  count: number
}

/** 4-connected component labeling of the non-line pixels (iterative, no recursion). */
export function labelRegions(mask: Uint8Array, width: number, height: number): LabelResult {
  const labels = new Int32Array(width * height)
  const stack = new Int32Array(width * height)
  let count = 0

  for (let start = 0; start < labels.length; start++) {
    if (mask[start] !== 0 || labels[start] !== 0) continue
    count++
    let sp = 0
    stack[sp++] = start
    labels[start] = count
    while (sp > 0) {
      const i = stack[--sp]
      const x = i % width
      const y = (i - x) / width
      if (x > 0 && mask[i - 1] === 0 && labels[i - 1] === 0) { labels[i - 1] = count; stack[sp++] = i - 1 }
      if (x < width - 1 && mask[i + 1] === 0 && labels[i + 1] === 0) { labels[i + 1] = count; stack[sp++] = i + 1 }
      if (y > 0 && mask[i - width] === 0 && labels[i - width] === 0) { labels[i - width] = count; stack[sp++] = i - width }
      if (y < height - 1 && mask[i + width] === 0 && labels[i + width] === 0) { labels[i + width] = count; stack[sp++] = i + width }
    }
  }
  return { labels, count }
}
