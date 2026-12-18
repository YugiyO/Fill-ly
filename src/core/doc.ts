import type { ColorTable } from './fillLayer'

/**
 * Everything the user can undo: colors, groups, merges and unfillable regions.
 * Treated as immutable: every action builds a new Doc and pushes it to the history.
 */
export interface Folder {
  name: string
  ids: number[]
  /** Id of the reference image whose colors this folder (e.g. a character) uses. None: the default reference. */
  reference?: number
}

export interface Doc {
  colors: ColorTable
  /** Each region is in at most one group. */
  groups: number[][]
  /** Fused regions: [representative (lowest id), ...other members]. */
  merges: number[][]
  /** Regions excluded from filling. */
  deleted: ReadonlySet<number>
  /** Names the user gave groups, keyed by the group's first region id (also the PSD folder name). */
  groupNames: Readonly<Record<number, string>>
  /** Folders of regions/groups (e.g. one per character); they become outer folders in a layered PSD. */
  folders: Folder[]
}

export const emptyDoc: Doc = { colors: [], groups: [], merges: [], deleted: new Set(), groupNames: {}, folders: [] }
