import { useEffect, useRef } from 'react'

/**
 * "+" button that opens the browser's color picker and reports the chosen color (0xRRGGBB)
 * once the picker is confirmed (the native 'change' event, not every drag step).
 */
export function AddColorButton({ onAdd, title }: { onAdd: (color: number) => void; title?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const onAddRef = useRef(onAdd)
  useEffect(() => { onAddRef.current = onAdd })

  useEffect(() => {
    const el = input.current!
    const onChange = () => onAddRef.current(parseInt(el.value.slice(1), 16))
    el.addEventListener('change', onChange)
    return () => el.removeEventListener('change', onChange)
  }, [])

  return (
    <label
      title={title ?? 'Add a color'}
      style={{ position: 'relative', padding: '2px 8px', border: '1px solid #888', borderRadius: 6, cursor: 'pointer', fontSize: 14, lineHeight: '20px' }}
    >
      +
      <input ref={input} type="color" defaultValue="#ff8800" aria-label="Add a color" style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }} />
    </label>
  )
}
