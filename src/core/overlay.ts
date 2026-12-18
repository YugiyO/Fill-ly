import type { RegionStats } from './regionStats'
import type { Stroke } from './strokes'

export interface OverlayOptions {
  /** Canvas size in CSS px and the image width, so one image px = dw / width. */
  dw: number
  dh: number
  width: number
  strokes: readonly Stroke[]
  /** The stroke being drawn (image px pairs) and its radius. */
  live: readonly number[] | null
  brush: number
  /** When given, region numbers are drawn. */
  numbers: RegionStats | null
  /** Regions in one group share an outline color. */
  groups: number[][]
  selected: ReadonlySet<number> | null
}

/** Outline color of every grouped region id (a different hue per group). */
export function groupOutlines(groups: number[][]): Map<number, string> {
  const outline = new Map<number, string>()
  groups.forEach((g, gi) => { for (const id of g) outline.set(id, `hsl(${Math.round(gi * 137.5) % 360} 90% 60%)`) })
  return outline
}

/** Scribbles (translucent red) and region numbers, drawn at screen resolution so text stays crisp at any zoom. */
export function drawOverlay(ctx: CanvasRenderingContext2D, o: OverlayOptions): void {
  ctx.clearRect(0, 0, o.dw, o.dh)
  const s = o.dw / o.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(255, 40, 40, 0.5)'
  const drawStroke = (r: number, pts: readonly number[]) => {
    if (pts.length < 2) return
    ctx.lineWidth = Math.max(2, 2 * r * s)
    ctx.beginPath()
    ctx.moveTo(pts[0] * s, pts[1] * s)
    if (pts.length === 2) ctx.lineTo(pts[0] * s + 0.01, pts[1] * s)
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i] * s, pts[i + 1] * s)
    ctx.stroke()
  }
  for (const st of o.strokes) drawStroke(st.r, st.pts)
  if (o.live) drawStroke(o.brush / 2, o.live)

  const { numbers } = o
  if (!numbers) return
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const outline = groupOutlines(o.groups)
  for (let id = 1; id <= numbers.count; id++) {
    if (numbers.area[id] === 0) continue
    const font = Math.max(11, Math.min((Math.sqrt(numbers.area[id]) * s) / 3, 24))
    ctx.font = `bold ${font}px sans-serif`
    ctx.lineWidth = font / 4
    ctx.strokeStyle = outline.get(id) ?? '#fff'
    ctx.fillStyle = o.selected?.has(id) ? '#e0008c' : '#000'
    const x = numbers.labelX[id] * s, y = numbers.labelY[id] * s
    ctx.strokeText(String(id), x, y)
    ctx.fillText(String(id), x, y)
  }
}
