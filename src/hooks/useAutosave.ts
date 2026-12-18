import { useEffect, useRef, useState } from 'react'
import { clearAutosave, loadAutosave, saveAutosave, type Autosave } from '../core/autosaveStore'

const DELAY = 2000

/**
 * Autosave to this browser: once the project has been quiet for a moment, `build()` is serialized
 * and stored. `build` returns null while there is nothing to save (or the project is still loading).
 * On start the previous autosave, if any, is offered as `found` until restored or dismissed.
 */
export type SaveState = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error'

export function useAutosave(build: () => string | null, deps: unknown[], /** Writes the linked project file: true/false for the result, null when no file is linked. */ alsoWrite?: (text: string) => Promise<boolean | null>) {
  const [found, setFound] = useState<Autosave | null>(null)
  const [enabled, setEnabled] = useState(false) // saving starts once the user has dealt with a found autosave
  const [state, setState] = useState<SaveState>('idle')
  const latest = useRef(build)
  const also = useRef(alsoWrite)
  useEffect(() => { latest.current = build; also.current = alsoWrite })

  useEffect(() => {
    // An autosave that also reached the project file is not offered again: the file has it.
    loadAutosave().then((a) => { const offer = a && !a.inFile ? a : null; setFound(offer); if (!offer) setEnabled(true) }).catch(() => setEnabled(true))
  }, [])

  useEffect(() => {
    if (!enabled) return
    if (!latest.current()) return
    setState('unsaved')
    const t = setTimeout(() => {
      const text = latest.current()
      if (!text) { setState('idle'); return }
      setState('saving')
      // The linked file is written first; the browser copy records whether the file got it. Browser storage is best effort.
      const file = also.current ? also.current(text).catch(() => false) : Promise.resolve(null)
      file.then((r) => saveAutosave(text, r === true).catch(() => {})
        .then(() => setState(r === false ? 'error' : 'saved')))
    }, DELAY)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])

  return {
    state,
    found,
    /** The saved project text, to load; saving resumes. */
    take: () => { const t = found?.text ?? null; setFound(null); setEnabled(true); return t },
    discard: () => { setFound(null); setEnabled(true); clearAutosave().catch(() => {}) },
  }
}
