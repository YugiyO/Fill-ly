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

## Deploy (Cloudflare Pages)

Fill-ly is a static site, so any static host works. Cloudflare Pages setup (one time, in the Cloudflare dashboard):

1. Workers & Pages > Create > Pages > Connect to Git, and pick this repo.
2. Production branch: `develop` (or `main` once you use it). Other branches get preview URLs.
3. Build command: `npm run build`. Build output directory: `dist`.
4. Environment variable `NODE_VERSION` = `22`.

`public/_headers` sets security and cache headers. The app is served from the site root, so no base path is needed.
