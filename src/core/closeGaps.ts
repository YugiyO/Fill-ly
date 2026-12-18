/** Separable square dilation (or erosion) of a binary mask. Out-of-bounds = `outside`. */
function morph(
  src: Uint8Array,
  width: number,
  height: number,
  radius: number,
  dilate: boolean,
): Uint8Array {
  const hit = dilate ? 1 : 0 // value that decides the result
  const outside = dilate ? 0 : 1 // erosion must not eat lines at the image border
  const tmp = new Uint8Array(src.length)
  const out = new Uint8Array(src.length)

  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width; x++) {
      let v = 1 - hit
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k
        const s = xx < 0 || xx >= width ? outside : src[row + xx]
        if (s === hit) { v = hit; break }
      }
      tmp[row + x] = v
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let v = 1 - hit
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k
        const s = yy < 0 || yy >= height ? outside : tmp[yy * width + x]
        if (s === hit) { v = hit; break }
      }
      out[y * width + x] = v
    }
  }
  return out
}

/** Morphological closing (dilate then erode): seals line gaps up to ~2*radius px. */
export function closeGaps(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
): Uint8Array {
  if (radius <= 0) return mask.slice()
  return morph(morph(mask, width, height, radius, true), width, height, radius, false)
}
