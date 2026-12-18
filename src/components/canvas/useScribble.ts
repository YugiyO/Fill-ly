import { useRef, useState } from 'react'
import type { Stroke } from '../../core/strokes'

/** Scribble tool: dragging on the canvas draws a stroke (brush = diameter in image px). `live` is the stroke being drawn. */
export function useScribble(enabled: boolean, brush: number, width: number, height: number, onStroke?: (s: Stroke) => void) {
  const live = useRef<number[] | null>(null)
  const [tick, setTick] = useState(0) // redraw trigger for the live stroke
  const redraw = () => setTick((t) => t + 1)

  const toImage = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height]
  }

  return {
    live,
    tick,
    handlers: {
      onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!enabled || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        live.current = [...toImage(e)]
        redraw()
      },
      onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
        const pts = live.current
        if (!pts) return
        const [x, y] = toImage(e)
        if (Math.hypot(x - pts[pts.length - 2], y - pts[pts.length - 1]) < 1) return // skip sub-pixel moves
        pts.push(x, y)
        redraw()
      },
      onPointerUp: () => {
        const pts = live.current
        if (!pts) return
        live.current = null
        onStroke?.({ r: brush / 2, pts })
        redraw()
      },
    },
  }
}
