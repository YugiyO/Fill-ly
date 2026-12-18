import { unpackRgb } from './color'
import { toHex } from './color'

/**
 * Adobe Swatch Exchange (.ase), which Procreate and Adobe apps import. Layout (big-endian):
 * "ASEF", version 1.0, block count, then one block per color:
 *   type 0x0001, block length, name (u16 length incl. terminator + UTF-16 + null),
 *   color model "RGB ", three float32 (0..1), color type u16 (2 = normal).
 * Each color is named by its hex code.
 */
export function buildAse(colors: number[]): ArrayBuffer {
  const blockLength = (name: string) => 2 + (name.length + 1) * 2 + 4 + 12 + 2
  const names = colors.map(toHex)
  const total = 12 + names.reduce((n, name) => n + 6 + blockLength(name), 0)
  const buf = new ArrayBuffer(total)
  const v = new DataView(buf)
  let o = 0
  const u16 = (x: number) => { v.setUint16(o, x); o += 2 }
  const u32 = (x: number) => { v.setUint32(o, x); o += 4 }
  const f32 = (x: number) => { v.setFloat32(o, x); o += 4 }
  const text = (s: string) => { for (let i = 0; i < s.length; i++) u16(s.charCodeAt(i)) }

  for (const ch of 'ASEF') v.setUint8(o++, ch.charCodeAt(0))
  u16(1); u16(0) // version 1.0
  u32(colors.length)
  colors.forEach((c, i) => {
    const name = names[i]
    u16(0x0001)
    u32(blockLength(name))
    u16(name.length + 1)
    text(name); u16(0)
    for (const ch of 'RGB ') v.setUint8(o++, ch.charCodeAt(0))
    for (const channel of unpackRgb(c)) f32(channel / 255)
    u16(2)
  })
  return buf
}
