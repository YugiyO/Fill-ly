import { expect, it } from 'vitest'
import { parsePaletteText } from '../src/core/paletteImport'

it('reads hex lists, with or without #, ignoring duplicates and junk', () => {
  expect(parsePaletteText('#ff0000\r\n00FF00\n\nnot a color\n#ff0000\n#12345\n')).toEqual([0xff0000, 0x00ff00])
})
it('reads comma lists and the "all reference colors" export (hex, tab, count)', () => {
  expect(parsePaletteText('#ff8800, #0000ff;123456')).toEqual([0xff8800, 0x0000ff, 0x123456])
  expect(parsePaletteText('#336699\t12044\n#ffffff\t900')).toEqual([0x336699, 0xffffff])
})
it('returns nothing for text without colors', () => {
  expect(parsePaletteText('hello')).toEqual([])
})
