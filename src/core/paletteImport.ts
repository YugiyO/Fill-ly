/**
 * Read colors from text: one hex code per line (#rrggbb or rrggbb), or several separated by commas or
 * semicolons. Anything after the first word of an entry is ignored, so the "All reference colors"
 * export (hex, tab, count) works too. Returns packed 0xRRGGBB numbers without duplicates, in order.
 */
export function parsePaletteText(text: string): number[] {
  const seen = new Set<number>()
  for (const entry of text.split(/[\r\n,;]+/)) {
    const word = entry.trim().split(/\s+/)[0]
    if (/^#?[0-9a-f]{6}$/i.test(word)) seen.add(parseInt(word.replace('#', ''), 16))
  }
  return [...seen]
}
