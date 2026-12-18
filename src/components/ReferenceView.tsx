import { packRgb } from '../core/color'
import { useEffect, useRef } from 'react'

interface Props {
  image: ImageData
  /** Eyedropper: called with 0xRRGGBB of the clicked pixel. */
  onPick: (color: number) => void
}

export function ReferenceView({ image, onPick }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = ref.current!
    c.width = image.width
    c.height = image.height
    c.getContext('2d')!.putImageData(image, 0, 0)
  }, [image])

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget
    const r = c.getBoundingClientRect()
    const x = Math.min(c.width - 1, Math.floor(((e.clientX - r.left) / r.width) * c.width))
    const y = Math.min(c.height - 1, Math.floor(((e.clientY - r.top) / r.height) * c.height))
    const p = (y * c.width + x) * 4
    const d = image.data
    onPick(packRgb(d[p], d[p + 1], d[p + 2]))
  }

  return <canvas ref={ref} onClick={handleClick} title="Click to pick a color" style={{ maxWidth: '100%', maxHeight: '40vh', cursor: 'crosshair' }} />
}
