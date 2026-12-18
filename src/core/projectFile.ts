/** A project file opened through the File System Access API, so autosave can write back to it (Chromium browsers). */
interface Handle {
  name: string
  getFile(): Promise<File>
  queryPermission?(d: { mode: 'readwrite' }): Promise<PermissionState>
  requestPermission?(d: { mode: 'readwrite' }): Promise<PermissionState>
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>
}
export type ProjectHandle = Handle

type Picker = (o: { types: { description: string; accept: Record<string, string[]> }[] }) => Promise<Handle[]>
const picker = (): Picker | undefined => (window as unknown as { showOpenFilePicker?: Picker }).showOpenFilePicker

export const canLinkFiles = () => !!picker()

/** Ask for a project file with write access. Null when cancelled or when the browser can't do it. */
export async function pickProjectFile(): Promise<{ file: File; handle: ProjectHandle } | null> {
  const pick = picker()
  if (!pick) return null
  try {
    const [handle] = await pick({ types: [{ description: 'Project', accept: { 'application/json': ['.json'] } }] })
    const granted = (await handle.requestPermission?.({ mode: 'readwrite' })) === 'granted'
    return { file: await handle.getFile(), handle: granted ? handle : (null as unknown as ProjectHandle) }
  } catch {
    return null // cancelled
  }
}

/** Overwrite the linked file; false when permission was lost. */
export async function writeProject(handle: ProjectHandle, text: string): Promise<boolean> {
  if ((await handle.queryPermission?.({ mode: 'readwrite' })) === 'denied') return false
  const w = await handle.createWritable()
  await w.write(text)
  await w.close()
  return true
}
