/** Colors are packed as 0xRRGGBB numbers. */
export const packRgb = (r: number, g: number, b: number): number => (r << 16) | (g << 8) | b
export const unpackRgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255]

/** '#rrggbb' for a packed color. */
export const toHex = (c: number) => '#' + c.toString(16).padStart(6, '0')
