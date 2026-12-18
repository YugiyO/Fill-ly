/** The flat fill layer, optionally on white with the line art multiplied on top. */
export function renderPngCanvas(fill: ImageData, lineArt: ImageData | null): HTMLCanvasElement {
  const { width, height } = fill
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')!
  const fc = new OffscreenCanvas(width, height)
  fc.getContext('2d')!.putImageData(fill, 0, 0)
  if (lineArt) {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
  }
  ctx.drawImage(fc, 0, 0)
  if (lineArt) {
    const lc = new OffscreenCanvas(width, height)
    lc.getContext('2d')!.putImageData(lineArt, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(lc, 0, 0)
  }
  return out
}
