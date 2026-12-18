/**
 * Pure edits of a Doc. Each function returns a NEW Doc (one undo step) and never touches React state,
 * so they can be tested on their own. `shown` is the color table the user currently sees
 * (their colors, with suggestions filling the gaps).
 */
import { autoGroupByColor } from './autoGroup'
import type { Doc } from './doc'
import type { ColorTable } from './fillLayer'
import { remapColors } from './remapColors'

export type Shown = ReadonlyArray<number | null>

// ---- derived views of a Doc ----

/** Merged regions: each group is [representative (lowest id), ...other members]. Returns the members that are merged away. */
export const awayOf = (merges: number[][]): Set<number> => new Set(merges.flatMap((g) => g.slice(1)))

/** Ids that don't stand for a region of their own: deleted ones and merged-away ones. */
export const inactiveIds = (doc: Pick<Doc, 'deleted' | 'merges'>): Set<number> => new Set([...doc.deleted, ...awayOf(doc.merges)])

/** Color table with some regions blanked, so they never join color groups. */
export const maskIds = (t: ColorTable, ids: ReadonlySet<number>): (number | null)[] => t.map((c, i) => (ids.has(i) ? null : c))

/** Region map with merges applied and deleted regions removed (their pixels count as "not fillable"). */
export function effectiveRegions(extended: Int32Array, count: number, doc: Pick<Doc, 'deleted' | 'merges'>): Int32Array {
  if (doc.deleted.size === 0 && doc.merges.length === 0) return extended
  const remap = regionRemap(count, doc)
  const out = extended.slice()
  for (let i = 0; i < out.length; i++) out[i] = remap[out[i]]
  return out
}

/** Where each original region id ends up: itself, its merge representative, or 0 when deleted. */
export function regionRemap(count: number, { deleted, merges }: Pick<Doc, 'deleted' | 'merges'>): Int32Array {
  const remap = new Int32Array(count + 1)
  for (let i = 0; i <= count; i++) remap[i] = deleted.has(i) ? 0 : i
  for (const g of merges) for (const m of g) remap[m] = deleted.has(m) ? 0 : g[0]
  return remap
}

/** A merged region stands for all of its members. */
export const withMembers = (merges: number[][], ids: number[]): number[] => ids.flatMap((id) => merges.find((g) => g[0] === id) ?? [id])

/** A group needs 2+ regions. */
const tidy = (gs: number[][]) => gs.filter((g) => g.length >= 2)

const largest = (ids: number[], area: ArrayLike<number>) => ids.reduce((a, b) => (area[b] > area[a] ? b : a))

// ---- carrying a Doc over to a new region map ----

/**
 * The region map changed (a slider moved): keep colors, deleted regions and merges by overlap with the old
 * map. Undo history refers to old ids so it restarts; groups are rebuilt from the carried colors.
 */
export function carryDoc(
  prev: Int32Array | null,
  next: { extended: Int32Array; count: number } | null,
  doc: Doc,
  autoGroup: boolean,
): Doc {
  const count = next ? next.count : 0
  const same = !!(next && prev && prev.length === next.extended.length)
  const carry = (table: ColorTable) => remapColors(prev!, table, next!.extended, count)

  const colors = same ? carry(doc.colors) : new Array<number | null>(count + 1).fill(null)

  const deleted = new Set<number>()
  if (same && doc.deleted.size > 0) {
    const flags = Array.from({ length: doc.colors.length }, (_, i) => (doc.deleted.has(i) ? 1 : null))
    carry(flags).forEach((v, i) => { if (v === 1) deleted.add(i) })
  }

  // New regions that mostly overlap members of one merge are merged again.
  const merges: number[][] = []
  if (same && doc.merges.length > 0) {
    const flags: (number | null)[] = new Array(doc.colors.length).fill(null)
    doc.merges.forEach((g, gi) => g.forEach((m) => { flags[m] = gi + 1 }))
    const byMerge = new Map<number, number[]>()
    carry(flags).forEach((v, i) => {
      if (v == null) return
      const list = byMerge.get(v)
      if (list) list.push(i)
      else byMerge.set(v, [i])
    })
    for (const ids of byMerge.values()) if (ids.length >= 2) merges.push(ids)
  }

  const groups = autoGroup ? autoGroupByColor([], maskIds(colors, new Set([...deleted, ...awayOf(merges)]))) : []
  return { colors, merges, deleted, groupNames: {}, folders: [], groups }
}

/** Which folder a region is in (-1: none); regions of one color are only auto-grouped within a folder. */
export const folderPart = (folders: Pick<Doc, 'folders'>['folders']) => {
  const at = new Map<number, number>()
  folders.forEach((f, i) => f.ids.forEach((id) => at.set(id, i)))
  return (id: number) => at.get(id) ?? -1
}

/** Split every group by folder: a group never spans two folders (the same color can then live in several characters). */
export function splitGroupsByFolder(doc: Doc): Doc {
  const part = folderPart(doc.folders)
  const groups = doc.groups.flatMap((g) => {
    const by = new Map<number, number[]>()
    for (const m of g) by.set(part(m), [...(by.get(part(m)) ?? []), m])
    return by.size === 1 ? [g] : [...by.values()].filter((p) => p.length >= 2)
  })
  return groups.length === doc.groups.length && groups.every((g, i) => g === doc.groups[i]) ? doc : { ...doc, groups }
}

// ---- coloring ----

/** Give `ids` one color. Auto-group: recolored regions leave their old group and join the group of the new color. */
export function applyColor(doc: Doc, ids: number[], value: number, autoGroup: boolean): Doc {
  if (ids.length === 0) return doc
  const colors = doc.colors.slice()
  for (const id of ids) colors[id] = value
  let groups = doc.groups
  if (autoGroup) {
    const left = doc.groups.map((g) => g.filter((m) => !ids.includes(m))).filter((g) => g.length >= 2)
    groups = autoGroupByColor(left, maskIds(colors, inactiveIds(doc)), new Set([value]), folderPart(doc.folders))
  }
  return { ...doc, colors, groups }
}

/** Joining a group (or a merge) means taking its color; a null color changes nothing. */
export function paint(doc: Doc, ids: number[], color: number | null | undefined): Doc {
  if (color == null) return doc
  const colors = doc.colors.slice()
  for (const id of ids) colors[id] = color
  return { ...doc, colors }
}

// ---- groups ----

/** Group the selected regions; old groups that overlap the selection are dissolved into it. */
export function groupRegions(doc: Doc, ids: number[]): Doc {
  if (ids.length < 2) return doc
  const picked = new Set(ids)
  return { ...doc, groups: [...doc.groups.filter((g) => !g.some((m) => picked.has(m))), ids] }
}

/** Dragging an unfillable region out of "no-need" restores it. */
function restored(doc: Doc, dragged: number[]): Doc {
  const ids = withMembers(doc.merges, dragged)
  return ids.some((m) => doc.deleted.has(m)) ? { ...doc, deleted: new Set([...doc.deleted].filter((m) => !ids.includes(m))) } : doc
}

/** Move regions into group `gi` (or out of every group when null); they take the group's color. */
export function moveToGroup(doc: Doc, shown: Shown, ids: number[], gi: number | null): Doc {
  let d = restored(doc, ids)
  const target = gi === null ? null : doc.groups[gi]
  if (target) d = paint(d, ids, target.map((m) => shown[m]).find((c) => c != null))
  const stripped = doc.groups.map((g) => g.filter((m) => !ids.includes(m)))
  const groups =
    target === null
      ? tidy(stripped)
      : tidy(stripped.map((g, i) => (doc.groups[i] === target ? [...g, ...ids.filter((m) => !g.includes(m))] : g)))
  return { ...d, groups }
}

/** Drop regions onto another region: they form a new group and take its color. */
export function pairRegions(doc: Doc, shown: Shown, dragged: number[], target: number): Doc {
  const ids = dragged.filter((m) => m !== target)
  if (ids.length === 0) return doc
  const d = paint(restored(doc, ids), ids, shown[target])
  return { ...d, groups: [...tidy(doc.groups.map((g) => g.filter((m) => m !== target && !ids.includes(m)))), [target, ...ids]] }
}

/** Unfillable regions get no color, tint, number or suggestion. */
export function makeUnfillable(doc: Doc, dragged: number[]): Doc {
  const ids = new Set(withMembers(doc.merges, dragged))
  return {
    ...doc,
    deleted: new Set([...doc.deleted, ...ids]),
    groups: tidy(doc.groups.map((g) => g.filter((m) => !ids.has(m)))),
  }
}

// ---- merging (fusing regions into ONE, unlike a group which only moves colors together) ----

/** Merge the picked regions. The merged region keeps the color of its largest part. Returns the representative id. */
export function mergeRegions(doc: Doc, shown: Shown, area: ArrayLike<number>, selected: Iterable<number>): { doc: Doc; rep: number } | null {
  const picked = [...selected].filter((id) => area[id] > 0)
  if (picked.length < 2) return null
  const all = [...new Set(withMembers(doc.merges, picked))].sort((a, b) => a - b)
  const rep = all[0]
  const away = new Set(all.slice(1))
  const d = paint(doc, [rep], shown[largest(picked, area)])
  return {
    rep,
    doc: {
      ...d,
      merges: [...doc.merges.filter((g) => !picked.includes(g[0])), all],
      groups: tidy(doc.groups.map((g) => g.filter((m) => !away.has(m)))),
    },
  }
}

/** Take one part out of a merged region; it keeps the color the merged region had. */
export function splitOut(doc: Doc, shown: Shown, rep: number, part: number): Doc {
  const g = doc.merges.find((x) => x[0] === rep)
  if (!g) return doc
  const rest = g.filter((m) => m !== part)
  const d = paint(doc, rest.length >= 2 ? [part, rest[0]] : [part, ...rest], shown[rep])
  return { ...d, merges: [...doc.merges.filter((x) => x !== g), ...(rest.length >= 2 ? [rest] : [])] }
}

/** Undo a merge: every part keeps the look it had. */
export function unmerge(doc: Doc, shown: Shown, rep: number): { doc: Doc; parts: number[] } | null {
  const g = doc.merges.find((x) => x[0] === rep)
  if (!g) return null
  return { parts: g, doc: { ...paint(doc, g, shown[rep]), merges: doc.merges.filter((x) => x !== g) } }
}

// ---- folders (e.g. one per character) ----

/** Put the selection into a new folder; regions leave any folder they were in. A group the selection only partly covers is split, so one color can live in several folders. */
export function folderFromSelection(doc: Doc, selected: ReadonlySet<number>): Doc {
  if (selected.size === 0) return doc
  const ids = new Set(selected)
  const rest = doc.folders.map((f) => ({ ...f, ids: f.ids.filter((m) => !ids.has(m)) })).filter((f) => f.ids.length > 0)
  return splitGroupsByFolder({ ...doc, folders: [...rest, { name: '', ids: [...ids] }] })
}

export function addToFolder(doc: Doc, i: number, ids: number[]): Doc {
  if (ids.length === 0 || i >= doc.folders.length) return doc
  const add = new Set(ids)
  const folders = doc.folders
    .map((f, j) => ({ ...f, ids: j === i ? [...new Set([...f.ids, ...add])] : f.ids.filter((m) => !add.has(m)) }))
    .filter((f, j) => j === i || f.ids.length > 0)
  return splitGroupsByFolder({ ...doc, folders })
}

export function moveFolder(doc: Doc, from: number, to: number): Doc {
  if (from === to || from >= doc.folders.length || to >= doc.folders.length) return doc
  const folders = doc.folders.slice()
  const [f] = folders.splice(from, 1)
  folders.splice(to, 0, f)
  return { ...doc, folders }
}

/** Tie a folder (e.g. one character) to a reference image; `null` goes back to the default reference. */
export function setFolderReference(doc: Doc, i: number, reference: number | null): Doc {
  const f = doc.folders[i]
  if (!f || (f.reference ?? null) === reference) return doc
  const { reference: _old, ...rest } = f
  return { ...doc, folders: doc.folders.map((x, j) => (j === i ? (reference == null ? rest : { ...rest, reference }) : x)) }
}

/** A reference was removed: its folders fall back to the default reference. */
export function dropReference(doc: Doc, reference: number): Doc {
  if (!doc.folders.some((f) => f.reference === reference)) return doc
  return { ...doc, folders: doc.folders.map((f) => (f.reference === reference ? { name: f.name, ids: f.ids } : f)) }
}

/** Colors as shown: the user's own color, else the suggestion; deleted regions show nothing. */
export const shownColors = (doc: Pick<Doc, 'colors' | 'deleted'>, suggestions: ColorTable): (number | null)[] =>
  doc.colors.map((c, i) => (doc.deleted.has(i) ? null : c ?? suggestions[i] ?? null))
