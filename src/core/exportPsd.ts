import { writePsd, type Psd } from 'ag-psd'
import { unpackRgb } from './color'
import { downloadBlob } from './download'
import { toHex } from './color'

type Pixels = { width: number; height: number; data: Uint8ClampedArray }

/**
 * Two-layer PSD: "Flat colors" (the fill layer) under "Line art" (the original image,
 * blend mode Multiply, so the white paper doesn't hide the colors).
 */
export function buildPsd(width: number, height: number, fill: Uint8ClampedArray, lineArt: Uint8ClampedArray): ArrayBuffer {
  const layer = (data: Uint8ClampedArray): Pixels => ({ width, height, data })
  const psd: Psd = {
    width,
    height,
    children: [
      { name: 'Flat colors', imageData: layer(fill) as unknown as ImageData },
      { name: 'Line art', blendMode: 'multiply', imageData: layer(lineArt) as unknown as ImageData },
    ],
  }
  return writePsd(psd)
}

/** How the fill is split into PSD layers. */
export type PsdSplit = 'one' | 'color' | 'region'

/**
 * Layered PSD with the fill split into several layers (one per filled color, or one per region),
 * each cropped to its own bounding box, under the "Line art" layer (Multiply).
 * The layers sit in PSD folders: one "Flat colors" folder per color split; per region split, one folder
 * for each region group ("Group 1", ...) plus "Ungrouped". Per region split, user folders (a set of
 * regions/groups, e.g. one character) wrap their groups in an outer folder.
 */
export function buildSplitPsd(
  width: number,
  height: number,
  extended: Int32Array,
  colors: ArrayLike<number | null | undefined>,
  lineArt: Uint8ClampedArray,
  split: 'color' | 'region',
  names: string[] = [],
  groups: number[][] = [],
  folderSets: { name: string; ids: number[] }[] = [],
): ArrayBuffer {
  const keyOf = (id: number): number => {
    const c = colors[id]
    if (id <= 0 || c == null) return -1
    return split === 'color' ? c : id
  }
  // Pass 1: bounding box of every layer.
  const boxes = new Map<number, { x0: number; y0: number; x1: number; y1: number; color: number }>()
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const id = extended[i]
      const k = keyOf(id)
      if (k < 0) continue
      const b = boxes.get(k)
      if (!b) boxes.set(k, { x0: x, y0: y, x1: x, y1: y, color: colors[id] as number })
      else { if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y }
    }
  }
  // Pass 2: paint each layer's pixels.
  const bufs = new Map<number, Uint8ClampedArray>()
  for (const [k, b] of boxes) bufs.set(k, new Uint8ClampedArray((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1) * 4))
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const k = keyOf(extended[i])
      if (k < 0) continue
      const b = boxes.get(k)!
      const o = ((y - b.y0) * (b.x1 - b.x0 + 1) + (x - b.x0)) * 4
      const d = bufs.get(k)!
      d.set(unpackRgb(b.color), o); d[o + 3] = 255
    }
  }
  const keys = [...boxes.keys()].sort((a, b) => a - b)
  const make = (k: number) => {
    const b = boxes.get(k)!
    return {
      name: split === 'color' ? toHex(b.color) : `Region ${k} ${toHex(b.color)}`,
      left: b.x0,
      top: b.y0,
      imageData: { width: b.x1 - b.x0 + 1, height: b.y1 - b.y0 + 1, data: bufs.get(k)! } as unknown as ImageData,
    }
  }
  type Layer = ReturnType<typeof make>
  type Folder = { name: string; opened: boolean; children: (Layer | Folder)[] }
  const folders: Folder[] = []
  if (split === 'color') {
    folders.push({ name: 'Flat colors', opened: true, children: keys.map(make) })
  } else {
    const folderOf = (id: number) => folderSets.findIndex((f) => f.ids.includes(id)) // -1 = none
    const inGroup = new Set<number>()
    const groupFolders = new Map<number, Folder[]>() // user folder index (or -1) -> its group folders
    groups.forEach((g, gi) => {
      const ks = keys.filter((k) => g.includes(k))
      for (const k of ks) inGroup.add(k)
      if (!ks.length) return
      const fi = folderOf(g[0])
      const list = groupFolders.get(fi) ?? []
      list.push({ name: names[gi] || `Group ${gi + 1}`, opened: true, children: ks.map(make) })
      groupFolders.set(fi, list)
    })
    const loose = new Map<number, number[]>() // user folder index (or -1) -> layers in no group
    for (const k of keys) {
      if (inGroup.has(k)) continue
      const fi = folderOf(k)
      loose.set(fi, [...(loose.get(fi) ?? []), k])
    }
    folderSets.forEach((f, fi) => {
      const children = [...(groupFolders.get(fi) ?? []), ...(loose.get(fi) ?? []).map(make)].reverse() // first in the app's list = top layer
      if (children.length) folders.push({ name: f.name || `Folder ${fi + 1}`, opened: true, children })
    })
    folders.push(...(groupFolders.get(-1) ?? []))
    const rest = loose.get(-1) ?? []
    if (rest.length) folders.push({ name: 'Ungrouped', opened: true, children: rest.map(make) })
  }
  const psd: Psd = {
    width,
    height,
    // ag-psd lists layers bottom to top, so the folder list is reversed: the first folder ends up on top in Photoshop's layer panel, as in the app. Line art stays above all.
    children: [...[...folders].reverse(), { name: 'Line art', blendMode: 'multiply', imageData: { width, height, data: lineArt } as unknown as ImageData }],
  }
  return writePsd(psd)
}

export const downloadPsd = (buffer: ArrayBuffer, filename: string) =>
  downloadBlob(new Blob([buffer], { type: 'image/vnd.adobe.photoshop' }), filename)
