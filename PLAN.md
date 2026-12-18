# Fill-ly: Line Art Auto Base-Color Tool, Project Plan

Use this file as the project brief for Claude Code in VSCode. Put it in the repo root. You can also copy the "Context for Claude Code" section into `CLAUDE.md`.

---

## Context for Claude Code

**Goal:** A web tool where the user uploads (1) 2D line art and (2) a reference image. The tool splits the line art into closed regions, suggests a base (flat) color per region from the reference, and lets the user change the color of any region. The output is a flat color layer that sits under the line art.

**Most use cases are "Case 2":** the reference is NOT the same drawing (different pose or a character sheet). So automatic matching is only a first guess. Manual recoloring is the main workflow.

**Principles**
- Client-side first: all image processing runs in the browser. No backend for the MVP.
- Keep a label map (one integer region id per pixel). Recoloring = changing a lookup table, so it is instant.
- Use the binary mask only to detect regions. Composite the original anti-aliased line art on top for the final image.
- Fills must extend a few pixels under the lines so there are no white halos.
- Run heavy work (labeling, k-means) in a Web Worker.

**Stack**
- TypeScript, Vite, React (or plain Canvas if simpler)
- `opencv.js` (WASM) or typed-array code for threshold, morphology, connected components
- Palette extraction: k-means in Lab color space
- Later: `onnxruntime-web` with a SAM-family model for segmentation and matching
- Export: Canvas to PNG; optional layered PSD with `ag-psd`

---

## .NET vs Node.js: recommendation

**Use TypeScript (Node.js tooling) for this tool.**

| Point | TypeScript / Node.js | .NET |
|---|---|---|
| Runs in browser | Yes, natively. Canvas, Web Workers, WASM, onnxruntime-web all work directly | Only through Blazor WASM, which has a weaker ecosystem for canvas and image processing |
| MVP needs a server? | No | Only if you pick Blazor Server or an API |
| Image libraries | opencv.js, sharp (server), canvas APIs | OpenCvSharp, ImageSharp, SkiaSharp (strong, but server-side) |
| ML models (SAM) | onnxruntime-web in browser | ONNX Runtime in .NET works well server-side |
| Interactive UI (click regions, instant recolor) | Best fit | Possible, but JS interop adds friction |

**Decision**
- The UI and region/recolor logic must be in the browser for instant feedback, so TypeScript is the practical choice.
- If a server is needed later (heavy SAM model, saving projects, user accounts), add one then:
  - ASP.NET Core + ONNX Runtime + OpenCvSharp fits your .NET experience, or
  - Python FastAPI if you want the widest ML ecosystem.
- Do not start with a backend. Add it only when a real need appears.

---

## Project structure (suggested)

```
lineart-colorizer/
  CLAUDE.md
  PLAN.md
  package.json
  vite.config.ts
  src/
    main.tsx
    App.tsx
    components/
      CanvasView.tsx        # draws fills + line art, handles clicks
      Toolbar.tsx           # threshold, gap-closing, export, undo/redo
      PalettePanel.tsx      # reference swatches, color picker
      ReferenceView.tsx     # reference image + eyedropper
    core/
      binarize.ts           # threshold line art to mask
      closeGaps.ts          # morphological closing / gap closing
      labelRegions.ts       # connected components to label map
      fillLayer.ts          # label map + color table to RGBA fill layer (dilated under lines)
      palette.ts            # k-means in Lab color space
      history.ts            # undo/redo of color table changes
      exportPng.ts
    workers/
      regionWorker.ts
      paletteWorker.ts
  tests/
```

---

## Milestones

### M1: Regions and manual recolor (core of the tool)
1. Load line art onto a canvas. Binarize with an adjustable threshold.
2. Gap-closing slider (morphological closing). Re-label regions when it changes.
3. Connected components to label map. Mark line pixels as region 0.
4. Click a region to select. Apply a color from a color picker.
5. Render fills under the original line art. Dilate fills 2 to 3 px under the lines.
6. Undo/redo. Export PNG (fill layer, and fill + lines composite).

**Done when:** a clean line art can be fully colored by clicking regions, with no halos and no UI freeze on a 3000 px image.

### M2: Reference image
1. Load a reference image next to the canvas.
2. Eyedropper on the reference: click to pick a color, apply to the selected region.
3. Palette extraction (k-means, Lab, 5 to 10 swatches, ignore near-white and near-black if requested). Click a swatch to apply.
4. Option: merge tiny regions into the largest neighbor (min area slider).

### M3: Automatic suggestions
1. Cheap heuristic first: assign colors by relative position/size of regions vs. dominant colors of the reference.
2. Then segment both images with SAM (onnxruntime-web). Match parts by position, size and embedding similarity (CLIP/DINO). Suggest the matched part's dominant color.
3. Show suggestions as editable defaults with an "accept all / reset" control.

### M4: Polish
- Group select (select several regions, recolor together).
- Scribble tool to close unclosed areas.
- Layered PSD export.
- Save/load a project (JSON with color table + settings).

---

## Known hard cases (test with these)
- Lines with large gaps, so fills leak
- Very thin regions (eyelashes) and tiny enclosed spots
- Hatching and screentone creating many tiny regions
- Anti-aliased or low-resolution lines producing jagged masks
- Large images: keep processing in a Worker and avoid per-pixel work on the main thread

---

## Suggested first prompts for Claude Code

1. "Read PLAN.md. Scaffold the Vite + React + TypeScript project with the structure above. Do not implement logic yet."
2. "Implement M1 steps 1 to 3: binarize, close gaps, label regions, in `src/core`, with unit tests using small synthetic images."
3. "Implement M1 steps 4 to 6: click-to-select, color picker, fill rendering under the line art, undo/redo, PNG export."
4. "Move region labeling into a Web Worker and test performance with a 3000x3000 px image."
5. "Implement M2: reference view, eyedropper, k-means palette in Lab space."

Work milestone by milestone and keep each step runnable.
