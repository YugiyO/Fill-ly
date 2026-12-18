import { useState } from 'react'
import { emptyDoc, type Doc } from '../core/doc'
import { createHistory, pushState, redo, undo, type History } from '../core/history'
import { useShortcuts } from './useShortcuts'

/**
 * The undoable document (colors, groups, merges, unfillable regions, names, folders) and its history.
 * Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z (or Ctrl+Y) redoes.
 */
export function useDocument() {
  const [history, setHistory] = useState<History<Doc>>(createHistory(emptyDoc))
  const doc = history.present

  useShortcuts([
    { key: 'z', mod: true, shift: false, run: () => setHistory(undo) },
    { key: 'z', mod: true, shift: true, run: () => setHistory(redo) },
    { key: 'y', mod: true, run: () => setHistory(redo) },
  ])

  return {
    doc,
    /** One undo step per user action. */
    commit: (next: Doc) => setHistory((h) => pushState(h, next)),
    /** Like commit, but skips actions that changed nothing (ops return the same Doc then). */
    change: (next: Doc) => { if (next !== doc) setHistory((h) => pushState(h, next)) },
    undo: () => setHistory(undo),
    redo: () => setHistory(redo),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    /** Start over with this document and an empty history (region ids changed, or a project was loaded). */
    reset: (next: Doc) => setHistory(createHistory(next)),
  }
}

export type DocumentState = ReturnType<typeof useDocument>
