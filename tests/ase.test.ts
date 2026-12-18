import { expect, it } from 'vitest'
import { buildAse } from '../src/core/exportAse'

it('writes a valid Adobe Swatch Exchange file', () => {
  const buf = buildAse([0xff8800, 0x0000ff])
  const v = new DataView(buf)
  const str = (o: number, n: number) => String.fromCharCode(...new Uint8Array(buf, o, n))
  expect(str(0, 4)).toBe('ASEF')
  expect([v.getUint16(4), v.getUint16(6), v.getUint32(8)]).toEqual([1, 0, 2])

  // First color block: type, length, name (7 chars + terminator), model, floats, type.
  expect(v.getUint16(12)).toBe(0x0001)
  const len = v.getUint32(14)
  expect(v.getUint16(18)).toBe(8)
  const name = Array.from({ length: 7 }, (_, i) => String.fromCharCode(v.getUint16(20 + i * 2))).join('')
  expect(name).toBe('#ff8800')
  expect(v.getUint16(20 + 7 * 2)).toBe(0)
  const model = 20 + 8 * 2
  expect(str(model, 4)).toBe('RGB ')
  expect(v.getFloat32(model + 4)).toBeCloseTo(1)
  expect(v.getFloat32(model + 8)).toBeCloseTo(0x88 / 255)
  expect(v.getFloat32(model + 12)).toBeCloseTo(0)
  expect(v.getUint16(model + 16)).toBe(2)

  // Block lengths add up to exactly the file size.
  expect(12 + 2 * (6 + len)).toBe(buf.byteLength)
  expect(v.getUint16(12 + 6 + len)).toBe(0x0001) // the second block starts right after
})
