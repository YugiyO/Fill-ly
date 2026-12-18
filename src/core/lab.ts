import { unpackRgb } from './color'

export type Lab = [number, number, number]

const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
const finv = (t: number) => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787)
const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c: number) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))

/** Lab of a packed 0xRRGGBB color. */
export const colorToLab = (c: number): Lab => rgbToLab(...unpackRgb(c))

export function rgbToLab(r: number, g: number, b: number): Lab {
  const R = lin(r), G = lin(g), B = lin(b)
  const x = f((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047)
  const y = f(0.2126729 * R + 0.7151522 * G + 0.072175 * B)
  const z = f((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

export function labToRgb([L, a, b]: Lab): [number, number, number] {
  const y = (L + 16) / 116
  const x = finv(y + a / 500) * 0.95047
  const z = finv(y - b / 200) * 1.08883
  const Y = finv(y)
  const cl = (v: number) => Math.min(255, Math.max(0, gam(Math.min(1, Math.max(0, v)))))
  return [
    cl(3.2404542 * x - 1.5371385 * Y - 0.4985314 * z),
    cl(-0.969266 * x + 1.8760108 * Y + 0.041556 * z),
    cl(0.0556434 * x - 0.2040259 * Y + 1.0572252 * z),
  ]
}

/** Pixels darker than this Lab lightness are treated as line art. */
export const LINE_L = 25
