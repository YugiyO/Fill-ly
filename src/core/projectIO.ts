import { toImageData } from './images'
import type { PaletteState } from './paletteGroups'
import { type ProjectFile, parseProject } from './project'

export interface LoadedReference { id: number; name: string; src: string; image: ImageData; palette: PaletteState | null }

/** Read a saved project file and decode its images. Throws a readable error when the file isn't a project. */
export async function loadProjectFile(file: File): Promise<{ project: ProjectFile; lineArt: ImageData; references: LoadedReference[]; activeReference: number | null }> {
  const project = parseProject(await file.text())
  const decode = async (dataUrl: string) => toImageData(await (await fetch(dataUrl)).blob())
  // Older files hold a single reference; it becomes reference 1 with the project's palette.
  const saved = project.references?.length
    ? project.references
    : project.reference ? [{ id: 1, name: 'Reference', src: project.reference, palette: project.palette.custom ? { ...project.palette, custom: project.palette.custom } : { ...project.palette, custom: [] } }] : []
  const references = await Promise.all(saved.map(async (r) => ({ ...r, image: await decode(r.src) })))
  const activeReference = references.find((r) => r.id === project.activeReference)?.id ?? references[0]?.id ?? null
  return { project, lineArt: await decode(project.lineArt), references, activeReference }
}
