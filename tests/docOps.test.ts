import { describe, expect, it } from 'vitest'
import { emptyDoc, type Doc } from '../src/core/doc'
import * as ops from '../src/core/docOps'

const doc = (p: Partial<Doc> = {}): Doc => ({ ...emptyDoc, colors: [null, null, null, null, null], ...p })
const RED = 0xff0000, BLUE = 0x0000ff

describe('derived views', () => {
  it('effectiveRegions merges members and blanks deleted regions', () => {
    const map = Int32Array.from([1, 2, 3, 3, 0])
    const out = ops.effectiveRegions(map, 3, { deleted: new Set([3]), merges: [[1, 2]] })
    expect([...out]).toEqual([1, 1, 0, 0, 0])
    expect(ops.effectiveRegions(map, 3, { deleted: new Set(), merges: [] })).toBe(map)
  })
  it('inactiveIds lists deleted and merged-away regions', () => {
    expect([...ops.inactiveIds({ deleted: new Set([4]), merges: [[1, 2, 3]] })].sort()).toEqual([2, 3, 4])
  })
})

describe('coloring and groups', () => {
  it('applyColor auto-groups regions that share the color and leaves the old group', () => {
    const d = doc({ colors: [null, RED, null, BLUE, BLUE], groups: [[3, 4]] })
    const out = ops.applyColor(d, [3], RED, true)
    expect(out.colors[3]).toBe(RED)
    expect(out.groups).toEqual([[1, 3]])
    expect(ops.applyColor(d, [], RED, true)).toBe(d)
  })
  it('moveToGroup takes the group color; moving out of every group ungroups', () => {
    const d = doc({ colors: [null, RED, RED, BLUE, null], groups: [[1, 2]] })
    const into = ops.moveToGroup(d, d.colors, [3], 0)
    expect(into.groups).toEqual([[1, 2, 3]])
    expect(into.colors[3]).toBe(RED)
    expect(ops.moveToGroup(into, into.colors, [3], null).groups).toEqual([[1, 2]])
  })
  it('pairRegions groups dragged regions with the target and paints them', () => {
    const d = doc({ colors: [null, RED, null, BLUE, null] })
    const out = ops.pairRegions(d, d.colors, [3], 1)
    expect(out.groups).toEqual([[1, 3]])
    expect(out.colors[3]).toBe(RED)
    expect(ops.pairRegions(d, d.colors, [1], 1)).toBe(d)
  })
  it('makeUnfillable removes regions from groups and restoring happens by dragging out', () => {
    const d = doc({ groups: [[1, 2, 3]] })
    const out = ops.makeUnfillable(d, [1, 2])
    expect([...out.deleted].sort()).toEqual([1, 2])
    expect(out.groups).toEqual([]) // one member left: not a group
    expect(ops.moveToGroup(out, out.colors, [1], null).deleted.has(1)).toBe(false)
  })
})

describe('merging', () => {
  const area = [0, 10, 50, 5, 0]
  it('merges into the lowest id with the largest part color, then unmerges', () => {
    const d = doc({ colors: [null, RED, BLUE, null, null], groups: [[2, 3, 4]] })
    const m = ops.mergeRegions(d, d.colors, area, [1, 2])!
    expect(m.rep).toBe(1)
    expect(m.doc.merges).toEqual([[1, 2]])
    expect(m.doc.colors[1]).toBe(BLUE)
    expect(m.doc.groups).toEqual([[3, 4]])
    const u = ops.unmerge(m.doc, m.doc.colors, 1)!
    expect(u.doc.merges).toEqual([])
    expect(u.doc.colors[2]).toBe(BLUE)
    expect(ops.mergeRegions(d, d.colors, area, [1])).toBeNull()
  })
  it('splitOut takes a part out and keeps the merged color', () => {
    const d = doc({ colors: [null, BLUE, null, null, null], merges: [[1, 2, 3]] })
    const out = ops.splitOut(d, d.colors, 1, 3)
    expect(out.merges).toEqual([[1, 2]])
    expect(out.colors[3]).toBe(BLUE)
  })
})

describe('folders', () => {
  it('a new folder steals regions from other folders and splits a group it only partly covers', () => {
    const d = doc({ groups: [[1, 2]], folders: [{ name: 'a', ids: [1, 4] }] })
    const out = ops.folderFromSelection(d, new Set([2]))
    expect(out.folders).toEqual([{ name: 'a', ids: [1, 4] }, { name: '', ids: [2] }])
    expect(out.groups).toEqual([])
    const whole = ops.folderFromSelection(d, new Set([1, 2]))
    expect(whole.folders).toEqual([{ name: 'a', ids: [4] }, { name: '', ids: [1, 2] }])
    expect(whole.groups).toEqual([[1, 2]])
    // the same color in two folders: auto-grouping keeps them apart
    const two = doc({ folders: [{ name: 'a', ids: [1, 2] }, { name: 'b', ids: [3, 4] }] })
    expect(ops.applyColor(two, [1, 2, 3, 4], 0xff0000, true).groups.map((g) => [...g].sort())).toEqual([[1, 2], [3, 4]])
    expect(ops.folderFromSelection(d, new Set())).toBe(d)
  })
  it('addToFolder and moveFolder', () => {
    const d = doc({ folders: [{ name: 'a', ids: [1] }, { name: 'b', ids: [2, 3] }] })
    expect(ops.addToFolder(d, 0, [2]).folders).toEqual([{ name: 'a', ids: [1, 2] }, { name: 'b', ids: [3] }])
    expect(ops.moveFolder(d, 0, 1).folders.map((f) => f.name)).toEqual(['b', 'a'])
    expect(ops.moveFolder(d, 0, 5)).toBe(d)
  })
})

describe('carryDoc', () => {
  it('keeps colors by overlap when the region map changes, and restarts otherwise', () => {
    const prev = Int32Array.from([1, 1, 2, 2])
    const next = { extended: Int32Array.from([1, 1, 1, 2]), count: 2 }
    const d = doc({ colors: [null, RED, BLUE], deleted: new Set([2]) })
    const out = ops.carryDoc(prev, next, d, true)
    expect(out.colors[1]).toBe(RED)
    expect(out.groups).toEqual([])
    expect(out.folders).toEqual([])
    const fresh = ops.carryDoc(null, next, d, true)
    expect(fresh.colors).toEqual([null, null, null])
  })
})

describe('folder references', () => {
  it('ties a folder to a reference and back', () => {
    const d = doc({ folders: [{ name: 'a', ids: [1] }, { name: 'b', ids: [2] }] })
    const t = ops.setFolderReference(d, 1, 7)
    expect(t.folders[1].reference).toBe(7)
    expect(ops.setFolderReference(t, 1, 7)).toBe(t)
    expect(ops.setFolderReference(t, 1, null).folders[1]).toEqual({ name: 'b', ids: [2] })
    expect(ops.setFolderReference(d, 5, 1)).toBe(d)
  })
  it('dropping a reference frees its folders only', () => {
    const d = doc({ folders: [{ name: 'a', ids: [1], reference: 2 }, { name: 'b', ids: [2], reference: 3 }] })
    expect(ops.dropReference(d, 2).folders).toEqual([{ name: 'a', ids: [1] }, { name: 'b', ids: [2], reference: 3 }])
    expect(ops.dropReference(d, 9)).toBe(d)
  })
})
