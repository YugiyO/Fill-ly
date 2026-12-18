import { downloadCanvas } from './download'
import { toHex } from './color'
import { type Swatch } from './swatch'

/** Palette as a strip of color squares (PNG). */
export function exportSwatchPng(swatches: Swatch[]): void {
  const size = 64
  const c = document.createElement('canvas')
  c.width = size * swatches.length
  c.height = size
  const ctx = c.getContext('2d')!
  swatches.forEach((s, i) => { ctx.fillStyle = toHex(s.color); ctx.fillRect(i * size, 0, size, size) })
  downloadCanvas(c, 'palette.png')
}
