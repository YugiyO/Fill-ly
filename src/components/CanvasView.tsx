import { useEffect, useMemo, useRef } from 'react'
import { highlightRegion, outlineThickness, renderFill, type ColorTable } from '../core/fillLayer'
import { dirtyRects, regionBounds, type RegionBounds } from '../core/regionBounds'
import { drawOverlay } from '../core/overlay'
import type { RegionStats } from '../core/regionStats'
import type { Stroke } from '../core/strokes'
import { useScribble } from './canvas/useScribble'
import { useZoom } from './canvas/useZoom'
import { ZoomBar } from './canvas/ZoomBar'

/** What the canvas effect keeps between renders, so a small change redraws only a small part. */
interface FillCache {
  extended: Int32Array
  lineArt: ImageData
  showAll: boolean
  bounds: RegionBounds
  colors: ColorTable
  selected: ReadonlySet<number> | null
  /** A highlighted part was drawn, so this cache can't be patched. */
  whole: boolean
  image: ImageData
  fill: OffscreenCanvas
  line: OffscreenCanvas
}

/** Region ids whose color or selection differs. */
function changedIds(oldColors: ColorTable, colors: ColorTable, oldSel: ReadonlySet<number> | null, sel: ReadonlySet<number> | null): number[] {
  const ids = new Set<number>()
  for (let i = 0; i < Math.max(oldColors.length, colors.length); i++) if ((oldColors[i] ?? null) !== (colors[i] ?? null)) ids.add(i)
  for (const id of oldSel ?? []) if (!sel?.has(id)) ids.add(id)
  for (const id of sel ?? []) if (!oldSel?.has(id)) ids.add(id)
  return [...ids]
}

interface Props {
  lineArt: ImageData
  /** Region map with merges applied and deleted regions removed. */
  extended: Int32Array
  colors: ColorTable
  selected: ReadonlySet<number> | null
  /** Bounding box of every region in `extended`; worked out here when not given. */
  bounds?: RegionBounds
  /** Region groups: numbers of regions in one group share an outline color. */
  groups?: number[][]
  showAll?: boolean
  /** When given, region numbers are drawn on top of the canvas. */
  numbers?: RegionStats | null
  /** additive = Ctrl/Shift/Cmd held (toggle in the selection). */
  onSelect: (region: number, additive: boolean) => void
  /** Extra controls shown at the right end of the zoom bar (e.g. Undo / Redo). */
  toolbarExtra?: React.ReactNode
  /** Region map before merging/deleting, and one part of it to highlight (e.g. a part of a merged region). */
  rawExtended?: Int32Array
  highlightPart?: number | null
  /** Scribble mode: dragging draws a stroke (brush = diameter in image px) instead of selecting. */
  scribble?: boolean
  brush?: number
  strokes?: readonly Stroke[]
  onStroke?: (s: Stroke) => void
}

/** Draws fills, then the original line art multiplied on top (keeps anti-aliasing), with zoom and scribbling. */
export function CanvasView({ lineArt, extended, colors, selected, groups, showAll, numbers, onSelect, toolbarExtra, scribble = false, brush = 6, strokes, onStroke, rawExtended, highlightPart, bounds: givenBounds }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const { width, height } = lineArt
  const { wrap, fit, zoom, zoomTo, dw, dh } = useZoom(canvas, width, height)
  const scribbling = useScribble(scribble, brush, width, height, onStroke)

  // Fills + line art (independent of zoom, so zooming doesn't redo this work). The fill layer is kept between
  // renders: when only colors or the selection changed, just the boxes of the changed regions are redrawn.
  const colorCount = colors.length - 1 // the color table has one entry per region id
  const computed = useMemo(() => (givenBounds ? null : regionBounds(extended, width, colorCount)), [givenBounds, extended, width, colorCount])
  const bounds = givenBounds ?? computed!
  const cache = useRef<FillCache | null>(null)
  useEffect(() => {
    const el = canvas.current!
    const height = lineArt.height
    const c = cache.current
    const whole = rawExtended != null && highlightPart != null // a highlighted part of a merged region: redraw everything
    const same = c && !whole && !c.whole && c.extended === extended && c.lineArt === lineArt && c.showAll === !!showAll && c.bounds === bounds
    let fill: FillCache
    if (same) {
      const changed = changedIds(c.colors, colors, c.selected, selected)
      if (changed.length === 0) return
      for (const r of dirtyRects(changed, bounds, width, height, outlineThickness(width))) {
        renderFill(extended, colors, c.image.data, selected, showAll, width, r)
        c.fill.getContext('2d')!.putImageData(c.image, 0, 0, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0)
      }
      fill = { ...c, colors, selected }
    } else {
      // Reuse the big buffers when the image is the same size (renderFill overwrites every pixel).
      const reuse = c && c.image.width === width && c.image.height === height
      const image = reuse ? c.image : new ImageData(width, height)
      renderFill(extended, colors, image.data, selected, showAll, width)
      if (rawExtended && highlightPart != null) highlightRegion(image.data, rawExtended, highlightPart, width)
      const fillCanvas = reuse ? c.fill : new OffscreenCanvas(width, height)
      fillCanvas.getContext('2d')!.putImageData(image, 0, 0)
      let line = c?.line
      if (!line || c?.lineArt !== lineArt) {
        line = new OffscreenCanvas(width, height)
        line.getContext('2d')!.putImageData(lineArt, 0, 0)
      }
      fill = { extended, lineArt, showAll: !!showAll, bounds, colors, selected, whole, image, fill: fillCanvas, line }
    }
    cache.current = fill

    if (el.width !== width || el.height !== height) { el.width = width; el.height = height }
    const ctx = el.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(fill.fill, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(fill.line, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
  }, [lineArt, extended, colors, selected, showAll, width, rawExtended, highlightPart, bounds])

  // Scribbles and region numbers.
  useEffect(() => {
    const o = overlay.current!
    const dpr = window.devicePixelRatio || 1
    o.width = Math.max(1, Math.round(dw * dpr))
    o.height = Math.max(1, Math.round(dh * dpr))
    const ctx = o.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawOverlay(ctx, { dw, dh, width, strokes: strokes ?? [], live: scribbling.live.current, brush, numbers: numbers ?? null, groups: groups ?? [], selected })
  }, [numbers, dw, dh, width, strokes, scribbling.tick, scribbling.live, brush, selected, groups])

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (scribble) return
    const c = e.currentTarget
    const r = c.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) / r.width) * c.width)
    const y = Math.floor(((e.clientY - r.top) / r.height) * c.height)
    const region = extended[y * c.width + x]
    if (region > 0) onSelect(region, e.ctrlKey || e.shiftKey || e.metaKey)
  }

  return (
    <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
      <ZoomBar zoom={zoom} fit={fit} zoomTo={zoomTo} extra={toolbarExtra} />
      <div ref={wrap} style={{ overflow: 'auto', maxHeight: '80vh', width: '100%' }}>
        <div style={{ position: 'relative', width: dw, height: dh }}>
          <canvas
            ref={canvas}
            onClick={handleClick}
            {...scribbling.handlers}
            onPointerCancel={scribbling.handlers.onPointerUp}
            style={{ display: 'block', width: dw, height: dh, cursor: scribble ? 'cell' : 'crosshair', background: '#fff', touchAction: scribble ? 'none' : 'auto' }}
          />
          <canvas ref={overlay} style={{ position: 'absolute', left: 0, top: 0, width: dw, height: dh, pointerEvents: 'none' }} />
        </div>
      </div>
    </div>
  )
}
