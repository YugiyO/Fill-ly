// Regenerates the synthetic fixtures: node e2e/fixtures/make.mjs
import sharp from 'sharp'
const out = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const line = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="white"/>
<g fill="none" stroke="#888888" stroke-width="4"><circle cx="110" cy="150" r="80"/><circle cx="85" cy="130" r="14"/><circle cx="135" cy="130" r="14"/><rect x="240" y="70" width="120" height="160"/></g></svg>`
const ref = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="100" height="200" fill="#d02020"/><rect x="100" width="100" height="200" fill="#20a040"/><rect x="200" width="100" height="200" fill="#2050d0"/></svg>`
await sharp(Buffer.from(line)).png().toFile(out + 'lineart.png')
await sharp(Buffer.from(ref)).png().toFile(out + 'reference.png')
