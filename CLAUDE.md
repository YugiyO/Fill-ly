# CLAUDE.md (Fill-ly)

See PLAN.md for the full brief. Summary:

- Web tool: upload line art + reference image; split line art into closed regions; suggest/recolor base colors; export flat color layer under the line art.
- Client-side only (TypeScript, Vite, React). No backend for the MVP.
- Keep a label map (region id per pixel); recoloring = changing a color lookup table.
- Binary mask only detects regions; composite the original anti-aliased lines on top.
- Fills extend 2-3 px under lines (no white halos).
- Heavy work (labeling, k-means) goes in Web Workers.
- Work milestone by milestone (M1 to M4); keep each step runnable.

Commands: `npm run dev`, `npm run build`, `npm run lint`.

## Code layout

- `src/core/`: pure logic, no React. `docOps.ts` holds every edit of the undoable `Doc` (each returns a new Doc, tested in `tests/docOps.test.ts`). Prefer adding new edits there over inline code in `App.tsx`.
- `src/hooks/`: React glue, one hook per concern: `useDocument` (undoable doc + history), `useEditor` (selection and edits, shortcuts), `useSuggestions` + `useColorSuggest` (suggested colors, DINOv3 worker, browser memory), `useRegions` (labeling worker), `useRegionViews` (derived maps), `useDetection` (threshold/gap/scribbles), `useReferences` + `usePalette` (references, palette worker and edits), `useShortcuts` (keyboard).
- `src/App.tsx`: only wires the hooks to the four columns in `src/components/columns/` (regions, canvas, controls, references) plus project load/save and menus. Keep it thin: new behavior goes in a hook or `core/`.
- Opt-in model tests: `RUN_MODEL_TESTS=1`; scoring against a saved project: `SCORE_PROJECT=<project.json> RUN_MODEL_TESTS=1 npx vitest run tools/score.test.ts` (a dev tool in `tools/`, not part of the normal test run). Add `SCORE_MEMORY_PROJECTS=a.json,b.json` to also score memory built from other drawings. The memory scoring helpers (`tools/memoryScore.ts`) have a fast synthetic test in `tests/memoryScore.test.ts`.
- End-to-end tests (Playwright, `e2e/*.e2e.ts`, synthetic fixtures in `e2e/fixtures/`): `npm run e2e` builds and serves the app, then drives it in a browser. Use `E2E_CHANNEL=msedge` (or `chrome`) for an installed browser, otherwise run `npx playwright install chromium` once.
