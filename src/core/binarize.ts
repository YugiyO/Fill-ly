/**
 * Threshold line art into a binary mask (1 = line pixel, 0 = background).
 * Transparent pixels are composited over white first, so PNG line art with
 * alpha works as well as black-on-white scans.
 */
export function binarize(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  threshold: number,
): Uint8Array {
  const mask = new Uint8Array(width * height)
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const a = rgba[p + 3] / 255
    const lum = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]
    const composited = lum * a + 255 * (1 - a)
    mask[i] = composited < threshold ? 1 : 0
  }
  return mask
}
