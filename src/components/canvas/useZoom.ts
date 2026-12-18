import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const MIN_ZOOM = 0.25
export const MAX_ZOOM = 16

/**
 * Zoom for the canvas. Zoom is relative to "fit" (the whole image visible); `fit` follows the container size.
 * Ctrl/Cmd + wheel zooms around the cursor, and the point under it stays put.
 */
export function useZoom(canvas: React.RefObject<HTMLCanvasElement | null>, width: number, height: number) {
  const wrap = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(1) // display px per image px when the whole image fits
  const [zoom, setZoom] = useState(1)
  const anchor = useRef<{ fx: number; fy: number; cx: number; cy: number } | null>(null)

  // A different image starts at "fit" again.
  const [dims, setDims] = useState(`${width}x${height}`)
  if (dims !== `${width}x${height}`) {
    setDims(`${width}x${height}`)
    setZoom(1)
  }

  useEffect(() => {
    const el = wrap.current!
    const update = () => {
      if (el.clientWidth > 0) setFit(Math.min(el.clientWidth / width, (window.innerHeight * 0.8) / height))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener('resize', update)
    return () => { ro.disconnect(); window.removeEventListener('resize', update) }
  }, [width, height])

  /** Change zoom, keeping the image point under (clientX, clientY) fixed (default: viewport center). */
  const zoomTo = (next: number, clientX?: number, clientY?: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
    const c = canvas.current!.getBoundingClientRect()
    const w = wrap.current!.getBoundingClientRect()
    const cx = clientX ?? w.left + w.width / 2
    const cy = clientY ?? w.top + w.height / 2
    anchor.current = { fx: (cx - c.left) / c.width, fy: (cy - c.top) / c.height, cx, cy }
    setZoom(z)
  }

  // After the new size is laid out, scroll so the anchored point stays under the cursor.
  useLayoutEffect(() => {
    const a = anchor.current
    if (!a) return
    anchor.current = null
    const c = canvas.current!.getBoundingClientRect()
    wrap.current!.scrollLeft += c.left + a.fx * c.width - a.cx
    wrap.current!.scrollTop += c.top + a.fy * c.height - a.cy
  }, [zoom, fit, canvas])

  // Ctrl/Cmd + wheel zooms (needs a non-passive listener to block page zoom). The newest zoom state is read via refs.
  const latest = useRef({ zoom, zoomTo })
  useEffect(() => { latest.current = { zoom, zoomTo } })
  useEffect(() => {
    const el = wrap.current!
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      latest.current.zoomTo(latest.current.zoom * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  return { wrap, fit, zoom, zoomTo, dw: width * fit * zoom, dh: height * fit * zoom }
}
