import { binarize } from './binarize'
import { closeGaps } from './closeGaps'
import { labelRegions } from './labelRegions'
import { drawStrokes, type Stroke } from './strokes'
import { mergeSmallAndExtend } from './mergeSmall'

/** Full pipeline: threshold -> close gaps -> label -> merge tiny -> extend under lines. */
export function computeRegions(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  threshold: number,
  gap: number,
  underLinePx: number,
  minArea = 0,
  strokes: readonly Stroke[] = [],
) {
  const lines = binarize(rgba, width, height, threshold)
  drawStrokes(lines, width, height, strokes) // scribbles count as line pixels
  const mask = closeGaps(lines, width, height, gap)
  const { labels, count } = labelRegions(mask, width, height)
  return mergeSmallAndExtend(labels, count, width, height, minArea, underLinePx)
}
