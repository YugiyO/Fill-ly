import { colorToLab } from './lab'

/** color = 0xRRGGBB; share = fraction of the sampled pixels. */
export interface Swatch { color: number; share: number }

/** The swatch color closest to `color` (CIELAB distance); `color` itself when there are no swatches. */
export function nearestSwatchColor(color: number, swatches: readonly Swatch[]): number {
  if (swatches.length === 0) return color
  const [L, a, b] = colorToLab(color)
  let best = color, bd = Infinity
  for (const s of swatches) {
    const [l2, a2, b2] = colorToLab(s.color)
    const d = (L - l2) ** 2 + (a - a2) ** 2 + (b - b2) ** 2
    if (d < bd) { bd = d; best = s.color }
  }
  return best
}
