import { useEffect, useRef } from 'react'

export interface Shortcut {
  key: string
  /** Ctrl (or Cmd) held. */
  mod: boolean
  /** Shift held; leave out to accept either. */
  shift?: boolean
  /** The shortcut only fires while this is true (default true). */
  when?: boolean
  run: () => void
}

/** True while the user types in a text-like field, where the browser's own shortcuts should win. */
const isTyping = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null
  return !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && ['text', 'number', 'search'].includes((el as HTMLInputElement).type)))
}

/** Global keyboard shortcuts. The list may change every render; the newest handlers always run. */
export function useShortcuts(shortcuts: Shortcut[]) {
  const latest = useRef(shortcuts)
  useEffect(() => { latest.current = shortcuts })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || isTyping(e)) return
      const key = e.key.toLowerCase()
      const hit = latest.current.find(
        (s) => s.when !== false && s.key.toLowerCase() === key && s.mod === (e.ctrlKey || e.metaKey) && (s.shift === undefined || s.shift === e.shiftKey),
      )
      if (!hit) return
      e.preventDefault()
      hit.run()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
