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
