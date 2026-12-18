import { extractPalette, type PaletteOptions } from '../core/extractPalette'
import { type Swatch } from '../core/swatch'

export interface PaletteRequest { id: number; rgba: Uint8ClampedArray; opts: PaletteOptions }
export interface PaletteResponse { id: number; swatches: Swatch[]; lineColors: Swatch[] }

self.onmessage = (e: MessageEvent<PaletteRequest>) => {
  const { id, rgba, opts } = e.data
  const res: PaletteResponse = { id, swatches: extractPalette(rgba, opts), lineColors: extractPalette(rgba, { k: 3, ignoreWhite: false, onlyDark: true }) }
  ;(self as unknown as Worker).postMessage(res)
}
