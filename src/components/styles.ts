import type { CSSProperties } from 'react'

/** A wrapping row of buttons / fields. */
export const row: CSSProperties = { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }

/** Dimmed small text, e.g. a region count. */
export const muted = (size = 12): CSSProperties => ({ opacity: 0.6, fontSize: size, fontWeight: 400 })

/** Header line shared by folders, groups and "Ungrouped" in the region list. */
export const headerStyle: CSSProperties = { display: 'flex', gap: 8, alignItems: 'center', padding: '2px 6px', fontWeight: 600 }
