import { packRgb, unpackRgb } from './color'
import type { Rect } from './regionBounds'

/** Color table: index = region id, value = 0xRRGGBB or null (uncolored). Index 0 unused. */
export type ColorTable = readonly (number | null)[]

/** Distinct pastel (0xRRGGBB) per region id, using golden-angle hues. */
export function regionTint(id: number): number {
  const h = ((id * 137.508) % 360) / 60
  const s = 0.55, l = 0.78
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs((h % 2) - 1))
  const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x]
  const m = l - c / 2
  return packRgb(Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255))
}

const HL = [255, 0, 160] // selection highlight (magenta: stands out on most fills)

/** Thickness of the selection outline in image px. */
export const outlineThickness = (width: number) => Math.max(2, Math.round(width / 300))

/** True when pixel i has a pixel t px to its left / right / above / below that is not `inside` (the pixel is on the region's edge). */
function onEdge(i: number, width: number, height: number, t: number, inside: (j: number) => boolean): boolean {
  const x = i % width, y = (i - x) / width
  return (
    (x >= t && !inside(i - t)) ||
    (x < width - t && !inside(i + t)) ||
    (y >= t && !inside(i - t * width)) ||
    (y < height - t && !inside(i + t * width))
  )
}

/** Mix the highlight color into pixel p by `amount`, or paint it translucent when the pixel is empty. */
function tint(out: Uint8ClampedArray, p: number, amount: number, emptyAlpha: number): void {
  if (out[p + 3] === 0) {
    out[p] = HL[0]; out[p + 1] = HL[1]; out[p + 2] = HL[2]; out[p + 3] = emptyAlpha
  } else {
    for (let k = 0; k < 3; k++) out[p + k] = out[p + k] * (1 - amount) + HL[k] * amount
  }
}

const solidHighlight = (out: Uint8ClampedArray, p: number) => { out[p] = HL[0]; out[p + 1] = HL[1]; out[p + 2] = HL[2]; out[p + 3] = 255 }

/** Per-id r, g, b (3 bytes each) of a color table, and which ids have a color. */
function rgbLookup(colors: ColorTable): { rgb: Uint8Array; has: Uint8Array } {
  const rgb = new Uint8Array(colors.length * 3)
  const has = new Uint8Array(colors.length)
  colors.forEach((c, i) => {
    if (c == null) return
    rgb.set(unpackRgb(c), i * 3)
    has[i] = 1
  })
  return { rgb, has }
}

/**
 * Render the flat fill layer into RGBA. Uncolored pixels stay transparent.
 * Selected regions get a magenta tint (also over filled colors) and, when `width`
 * is given, a solid outline around the selection.
 */
export function renderFill(
  extended: Int32Array,
  colors: ColorTable,
  out: Uint8ClampedArray,
  selected: ReadonlySet<number> | null = null,
  showAll = false,
  width = 0,
  /** Only render (and write) this rectangle; the rest of `out` is left as it is. Needs `width`. */
  rect?: Rect,
): void {
  // Every pixel is one of a few looks per region id, so build those once as packed RGBA words and copy them.
  // (Little-endian: the first byte, red, is the lowest.)
  const n = colors.length
  const fills = rgbLookup(colors)
  const tints = showAll ? rgbLookup(Array.from({ length: n }, (_, i) => regionTint(i))) : null
  const px = new Uint8ClampedArray(4)
  const word = new Uint32Array(px.buffer)
  const base = new Uint32Array(n) // the region's own look: its fill, its tint, or transparent
  const selected32 = new Uint32Array(n) // the same look, with the selection tint over it
  const isSel = new Uint8Array(n)
  if (selected) for (const id of selected) if (id >= 0 && id < n) isSel[id] = 1
  for (let id = 0; id < n; id++) {
    px.fill(0)
    if (fills.has[id]) px.set([fills.rgb[id * 3], fills.rgb[id * 3 + 1], fills.rgb[id * 3 + 2], 255])
    else if (tints && id > 0) px.set([tints.rgb[id * 3], tints.rgb[id * 3 + 1], tints.rgb[id * 3 + 2], 200])
    base[id] = word[0]
    if (isSel[id]) { tint(px, 0, 0.35, 110); selected32[id] = word[0] }
  }
  px.set([HL[0], HL[1], HL[2], 255])
  const outlineWord = word[0]
  const anySelected = selected != null && selected.size > 0
  const out32 = new Uint32Array(out.buffer, out.byteOffset, out.length >> 2)

  // Without a width the map is one long row (no outline).
  const W = width > 0 ? width : extended.length
  const H = width > 0 ? Math.floor(extended.length / width) : 1
  const { x0, y0, x1, y1 } = rect ?? { x0: 0, y0: 0, x1: W, y1: H }
  const t = outlineThickness(width)
  const outline = anySelected && width > 0

  for (let y = y0; y < y1; y++) {
    for (let x = x0, i = y * W + x0; x < x1; x++, i++) {
      const id = extended[i]
      if (!isSel[id]) { out32[i] = base[id]; continue }
      // On the selection's edge when a pixel t px away (left, right, above, below) is not selected.
      const edge = outline && ((x >= t && !isSel[extended[i - t]]) || (x < W - t && !isSel[extended[i + t]]) || (y >= t && !isSel[extended[i - t * W]]) || (y < H - t && !isSel[extended[i + t * W]]))
      out32[i] = edge ? outlineWord : selected32[id]
    }
  }
}

/**
 * Highlight one region of a map (tint + outline), e.g. a part of a merged region that is no
 * longer a region of its own in the display map. `raw` is the map that still contains it.
 */
export function highlightRegion(out: Uint8ClampedArray, raw: Int32Array, id: number, width: number): void {
  const height = Math.floor(raw.length / width)
  const t = outlineThickness(width)
  const isPart = (j: number) => raw[j] === id
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== id) continue
    const p = i * 4
    tint(out, p, 0.5, 140)
    if (onEdge(i, width, height, t, isPart)) solidHighlight(out, p)
  }
}
