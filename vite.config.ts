import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * onnxruntime-web ships a 25.6 MiB wasm that the bundler copies into dist/assets, but transformers.js
 * loads it from the jsDelivr CDN at runtime (it sets wasmPaths itself), so the copy is never fetched.
 * Static hosts cap one file at 25 MiB (Cloudflare), so leave it out of the build.
 */
const dropUnusedOrtWasm = (): Plugin => ({
  name: 'drop-unused-ort-wasm',
  apply: 'build',
  generateBundle(_, bundle) {
    for (const name of Object.keys(bundle)) if (/ort-wasm.*\.wasm$/.test(name)) delete bundle[name]
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), dropUnusedOrtWasm()],
})
