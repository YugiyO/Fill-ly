import type { Doc } from './doc'
import { downloadCanvas } from './download'
import { renderPngCanvas } from './exportPng'
import { buildPsd, buildSplitPsd, downloadPsd } from './exportPsd'
import { renderFill, type ColorTable } from './fillLayer'

/** What an export needs from the current drawing. */
export interface ExportSource {
  lineArt: ImageData
  /** Region map with merges applied and deleted regions removed. */
  regions: Int32Array
  /** Colors as shown (manual + suggestions). */
  shown: ColorTable
  doc: Pick<Doc, 'groups' | 'groupNames' | 'folders'>
}

/** The flat fill layer as RGBA (uncolored pixels transparent). */
function flatFill(src: ExportSource): ImageData {
  const fill = new ImageData(src.lineArt.width, src.lineArt.height)
  renderFill(src.regions, src.shown, fill.data)
  return fill
}

export type PsdLayout = 'one' | 'color' | 'region'

/** Layered PSD: one fill layer, or one layer per color / per region (inside group and user folders), under the line art. */
export function exportPsd(src: ExportSource, layout: PsdLayout): void {
  const { lineArt, regions, shown, doc } = src
  const { width, height } = lineArt
  if (layout === 'one') {
    downloadPsd(buildPsd(width, height, flatFill(src).data, lineArt.data), 'colored.psd')
    return
  }
  const names = doc.groups.map((g, gi) => doc.groupNames[g[0]] || `Group ${gi + 1}`)
  const psd = buildSplitPsd(width, height, regions, shown, lineArt.data, layout, names, doc.groups, doc.folders)
  downloadPsd(psd, layout === 'color' ? 'colored-by-color.psd' : 'colored-by-region.psd')
}

/** PNG of the fill layer, or of the fill with the line art multiplied on top. */
export function exportPng(src: ExportSource, withLines: boolean): void {
  downloadCanvas(renderPngCanvas(flatFill(src), withLines ? src.lineArt : null), withLines ? 'colored.png' : 'fill-layer.png')
}
