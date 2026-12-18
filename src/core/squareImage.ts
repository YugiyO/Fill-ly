import { DEFAULT_GEO, letterbox } from './dense'

/**
 * Letterbox an image into the model's size x size square (browser only).
 * pad 'white' composites onto white (what the model sees); 'transparent' keeps alpha so
 * background pixels can be ignored when reading colors.
 */
export function toSquare(img: ImageData, pad: 'white' | 'transparent'): ImageData {
  const n = DEFAULT_GEO.size
  const lb = letterbox(img.width, img.height)
  const src = new OffscreenCanvas(img.width, img.height)
  src.getContext('2d')!.putImageData(img, 0, 0)
  const dst = new OffscreenCanvas(n, n)
  const ctx = dst.getContext('2d', { willReadFrequently: true })!
  if (pad === 'white') {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, n, n)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, lb.offX, lb.offY, img.width * lb.scale, img.height * lb.scale)
  return ctx.getImageData(0, 0, n, n)
}
