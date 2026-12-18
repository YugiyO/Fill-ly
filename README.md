# Fill-ly

Fill-ly colors line art for you. Upload line art and a reference image: it splits the line art into closed regions, suggests base colors from the reference, and exports a flat color layer under the line art (PNG, PSD, palettes). Everything runs in your browser; nothing is uploaded.

## Develop

```
npm install
npm run dev     # dev server
npm run build   # production build
npm run lint
npm test        # unit tests
npm run e2e     # browser tests (Playwright)
```

See `PLAN.md` for the project brief and `CLAUDE.md` for the code layout.

Saved project and memory files keep the internal id `lineart-colorizer`, so files saved before the rename still open.

## Deploy (Cloudflare)

Fill-ly is a static site, so any static host works. On Cloudflare (Workers & Pages > Create > Connect to Git, pick this repo, production branch `develop`):

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy` (reads `wrangler.jsonc`, which serves `dist/` as static assets)
- Variable `NODE_VERSION` = `22` (optional)

`public/_headers` sets security and cache headers. The app is served from the site root, so no base path is needed.

Cloudflare allows at most 25 MiB per file. onnxruntime-web's 25.6 MiB wasm is therefore left out of `dist/` (see `vite.config.ts`); transformers.js loads it from the jsDelivr CDN at runtime anyway.

Push to `develop` for a preview build; production deploys from `main`.
