import type { Doc, Folder } from './doc'
import type { PaletteState } from './paletteGroups'
import type { Stroke } from './strokes'

/** Everything needed to continue working later. Images are embedded as data URLs. */
export interface ProjectFile {
  app: 'lineart-colorizer'
  version: 1
  /** Original line art / reference files as data URLs. */
  lineArt: string
  /** The active reference (older files have only this one). */
  reference: string | null
  /** Every reference image with its own palette edits; folders point at them by id. Older files have none. */
  references?: ProjectReference[]
  activeReference?: number
  /** Region count when saved; used to check that the same regions were found again. */
  regionCount: number
  settings: { threshold: number; gap: number; minArea: number; autoGroup: boolean; brush: number }
  strokes: Stroke[]
  doc: { colors: (number | null)[]; groups: number[][]; merges: number[][]; deleted: number[]; /** older files have none */ groupNames?: Record<number, string>; folders?: Folder[] }
  palette: Omit<PaletteState, 'custom'> & { /** colors added by hand (older files have none) */ custom?: number[] }
}

export interface ProjectReference { id: number; name: string; src: string; palette: PaletteState | null }

export const docToJson = (d: Doc): ProjectFile['doc'] => ({
  colors: d.colors.map((c) => c ?? null),
  groups: d.groups,
  merges: d.merges,
  deleted: [...d.deleted],
  groupNames: d.groupNames,
  folders: d.folders,
})

export const docFromJson = (j: ProjectFile['doc']): Doc => ({
  colors: j.colors,
  groups: j.groups,
  merges: j.merges,
  deleted: new Set(j.deleted),
  groupNames: j.groupNames ?? {},
  folders: j.folders ?? [],
})

export const serializeProject = (p: ProjectFile): string => JSON.stringify(p)

/** Parse and sanity-check a project file; throws an Error with a readable message. */
export function parseProject(text: string): ProjectFile {
  let p: ProjectFile
  try {
    p = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  if (!p || p.app !== 'lineart-colorizer') throw new Error('This is not a Lineart Colorizer project file.')
  if (p.version !== 1) throw new Error(`Unsupported project version: ${String(p.version)}.`)
  if (typeof p.lineArt !== 'string' || !p.doc || !Array.isArray(p.doc.colors)) throw new Error('The project file is incomplete.')
  return p
}
