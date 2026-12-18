import { expect, it } from 'vitest'
import { readPsd } from 'ag-psd'
import { buildPsd, buildSplitPsd } from '../src/core/exportPsd'

it('writes a PSD with two layers', () => {
  const w = 4, h = 4
  const fill = new Uint8ClampedArray(w * h * 4).fill(255)
  const lines = new Uint8ClampedArray(w * h * 4).fill(0)
  const buf = buildPsd(w, h, fill, lines)
  const head = String.fromCharCode(...new Uint8Array(buf, 0, 4))
  expect(head).toBe('8BPS')
  expect(buf.byteLength).toBeGreaterThan(100)
})

it('splits the fill into layers per color or per region', () => {
  const w = 4, h = 2
  const ext = Int32Array.from([1, 1, 2, 2, 1, 1, 3, 3])
  const colors = [null, 0xff0000, 0xff0000, 0x00ff00]
  const lines = new Uint8ClampedArray(w * h * 4)
  const names = (split: 'color' | 'region') =>
    readPsd(buildSplitPsd(w, h, ext, colors, lines, split), { skipLayerImageData: true, skipCompositeImageData: true, skipThumbnail: true }).children!.map((c) => c.name)
  expect(names('color')).toEqual(['Flat colors', 'Line art'])
  expect(names('region')).toEqual(['Ungrouped', 'Line art'])
  const grouped = readPsd(buildSplitPsd(w, h, ext, colors, lines, 'region', ['Body'], [[1, 2]]), { skipLayerImageData: true, skipCompositeImageData: true, skipThumbnail: true })
  expect(grouped.children!.map((c) => c.name)).toEqual(['Ungrouped', 'Body', 'Line art'])
  expect(grouped.children!.find((c) => c.name === 'Body')!.children!.map((c) => c.name)).toHaveLength(2)
  const nested = readPsd(buildSplitPsd(w, h, ext, colors, lines, 'region', ['Body'], [[1, 2]], [{ name: 'Sonic', ids: [1, 3] }]), { skipLayerImageData: true, skipCompositeImageData: true, skipThumbnail: true })
  expect(nested.children!.map((c) => c.name)).toEqual(['Sonic', 'Line art'])
  expect(nested.children![0].children!.map((c) => c.name)).toEqual([expect.stringContaining('Region 3'), 'Body'])
})
