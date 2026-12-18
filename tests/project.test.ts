import { describe, expect, it } from 'vitest'
import { docFromJson, docToJson, parseProject, serializeProject, type ProjectFile } from '../src/core/project'

const sample = (): ProjectFile => ({
  app: 'lineart-colorizer',
  version: 1,
  lineArt: 'data:image/png;base64,AAAA',
  reference: null,
  regionCount: 3,
  settings: { threshold: 160, gap: 2, minArea: 0, autoGroup: true, brush: 6 },
  strokes: [{ r: 3, pts: [1, 2, 3, 4] }],
  doc: docToJson({ colors: [null, 0xff0000, null, 0x00ff00], groups: [[1, 3]], merges: [[2, 4]], deleted: new Set([5]), groupNames: { 1: 'Shoes' }, folders: [{ name: 'Sonic', ids: [1, 3] }] }),
  palette: { opts: { k: 12, ignoreWhite: true }, removed: [255], moved: [[0xff0000, 'light']] },
})

describe('project file', () => {
  it('round-trips the document', () => {
    const p = parseProject(serializeProject(sample()))
    const d = docFromJson(p.doc)
    expect(d.colors).toEqual([null, 0xff0000, null, 0x00ff00])
    expect(d.groups).toEqual([[1, 3]])
    expect(d.merges).toEqual([[2, 4]])
    expect(d.deleted.has(5)).toBe(true)
    expect(p.strokes).toEqual([{ r: 3, pts: [1, 2, 3, 4] }])
  })
  it('rejects other files with a readable message', () => {
    expect(() => parseProject('not json')).toThrow(/not valid JSON/)
    expect(() => parseProject('{"hello":1}')).toThrow(/not a Lineart Colorizer/)
  })
})
