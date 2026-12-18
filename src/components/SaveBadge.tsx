import type { SaveState } from '../hooks/useAutosave'

const LOOK: Record<Exclude<SaveState, 'idle'>, { color: string; text: string }> = {
  unsaved: { color: '#e0a030', text: 'Unsaved changes' },
  saving: { color: '#4c8dff', text: 'Saving...' },
  saved: { color: '#3fb950', text: 'Saved' },
  error: { color: '#f85149', text: 'Save failed' },
}

/** Autosave status, top right: amber while changes wait, blue while writing, green once saved, red on failure. */
export function SaveBadge({ state, file }: { state: SaveState; file?: string }) {
  if (state === 'idle') return null
  const { color, text } = LOOK[state]
  return (
    <div role="status" aria-label="Autosave status" title={file ? `Autosave writes to ${file}` : 'Autosaved in this browser'}
      style={{ position: 'fixed', top: 10, right: 14, zIndex: 10, display: 'flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 12, border: `1px solid ${color}`, color, background: '#1a1a1a', fontSize: 12 }}>
      <span style={{ width: 8, height: 8, borderRadius: 4, background: color }} />
      {text}{file ? ` · ${file}` : ''}
    </div>
  )
}
