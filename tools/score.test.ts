import { expect, it } from 'vitest'
import fs from 'node:fs'
import sharp from 'sharp'
import { computeRegions } from '../src/core/computeRegions'
import { DEFAULT_GEO, letterbox, matchRegions, patchSwatchHistograms, regionFeatures } from '../src/core/dense'
import { denseFeatures, loadDenseModel } from '../src/core/denseModel'
import { computeRegionStats } from '../src/core/regionStats'
import { propagateColors } from '../src/core/propagate'
import { MEMORY_WIN_SIM } from '../src/core/memory'
import { nearestSwatchColor } from '../src/core/swatch'
import { rgbToLab } from '../src/core/lab'
import { blendPredictor, evaluate, format, makeRng, makeSplits, memoryFromScenes, memoryPredictor, reviewMemory, withoutSources, type Scene } from './memoryScore'

// Opt-in: SCORE_PROJECT=<project.json> RUN_MODEL_TESTS=1 npx vitest run tools/score.test.ts
// Optional: SCORE_MEMORY_PROJECTS=a.json,b.json scores memory built from other finished drawings (same feature size).
const run = process.env.SCORE_PROJECT ? it : it.skip
const dataUrl = (s: string) => Buffer.from(s.split(',')[1], 'base64')
const decode = async (buf: Buffer) => {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { rgba: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), w: info.width, h: info.height }
}
const square = async (buf: Buffer, pad: 'white' | 'transparent') => {
  const n = DEFAULT_GEO.size
  const bg = pad === 'white' ? { r: 255, g: 255, b: 255, alpha: 1 } : { r: 0, g: 0, b: 0, alpha: 0 }
  let img = sharp(buf).ensureAlpha()
  if (pad === 'white') img = img.flatten({ background: '#ffffff' }).ensureAlpha()
  const { data } = await img.resize(n, n, { fit: 'contain', background: bg }).raw().toBuffer({ resolveWithObject: true })
  return new Uint8ClampedArray(data.buffer, data.byteOffset, data.length)
}
const cacheFeat = async (key: string, f: () => Promise<{ data: Float32Array; dim: number }>) => {
  const p = `${process.env.SCORE_CACHE ?? '.'}/${key}.bin`
  if (fs.existsSync(p)) { const b = fs.readFileSync(p); const dim = b.readUInt32LE(0); return { dim, data: new Float32Array(b.buffer.slice(b.byteOffset + 4, b.byteOffset + b.length)) } }
  const r = await f()
  const head = Buffer.alloc(4); head.writeUInt32LE(r.dim)
  fs.writeFileSync(p, Buffer.concat([head, Buffer.from(r.data.buffer)]))
  return r
}

let model: Awaited<ReturnType<typeof loadDenseModel>> | null = null
const getModel = async () => (model ??= await loadDenseModel())

/** Decode a saved project, find its regions and read the model's features for them (cached per `tag`). */
async function prepare(path: string, tag: string) {
  const proj = JSON.parse(fs.readFileSync(path, 'utf8'))
  const artBuf = dataUrl(proj.lineArt), refBuf = dataUrl(proj.reference)
  const art = await decode(artBuf)
  const s = proj.settings
  const { extended, count } = computeRegions(art.rgba, art.w, art.h, s.threshold, s.gap, 3, s.minArea, proj.strokes ?? [])
  const deleted = new Set<number>(proj.doc.deleted)
  const eff = extended.slice()
  for (let i = 0; i < eff.length; i++) if (deleted.has(eff[i])) eff[i] = 0
  const stats = computeRegionStats(eff, art.w, art.h, count)
  const colors: (number | null)[] = proj.doc.colors
  const truth: number[] = []
  for (let l = 1; l <= count; l++) if (colors[l] != null && !deleted.has(l) && stats.area[l] > 0) truth.push(l)
  const geo = DEFAULT_GEO
  const fArt = await cacheFeat(tag + 'art', async () => denseFeatures(await getModel(), await square(artBuf, 'white'), geo))
  const rf = regionFeatures(fArt.data, fArt.dim, eff, art.w, art.h, count, letterbox(art.w, art.h, geo), stats.labelX, stats.labelY, geo)
  const scene: Scene = { region: rf, dim: fArt.dim, count, colors, truth }
  return { proj, refBuf, count, colors, stats, truth, scene, fArt, geo }
}

run('score suggestion modes against a hand-colored project', async () => {
  const main = await prepare(process.env.SCORE_PROJECT!, '')
  const { proj, refBuf, count, colors, stats, truth, scene, fArt, geo } = main
  const rf = scene.region
  console.log('regions', count, 'project says', proj.regionCount)
  const swatchInts = [...new Set(truth.map((l) => colors[l]!))]
  const swLab = swatchInts.map((c) => rgbToLab((c >> 16) & 255, (c >> 8) & 255, c & 255))
  console.log('scored regions', truth.length, 'swatches', swatchInts.length)
  const fRef = await cacheFeat('ref', async () => denseFeatures(await getModel(), await square(refBuf, 'white'), geo))
  const refSq = await square(refBuf, 'transparent')
  const { hist, valid } = patchSwatchHistograms(refSq, swLab, false, geo)

  const score = (pred: (l: number) => number | null | undefined, ids = truth) => {
    let ok = 0, aok = 0, atot = 0, none = 0
    for (const l of ids) {
      const p = pred(l)
      atot += stats.area[l]
      if (p == null) { none++; continue }
      if (p === colors[l]) { ok++; aok += stats.area[l] }
    }
    return `acc ${(100 * ok / ids.length).toFixed(1)}%  area-acc ${(100 * aok / atot).toFixed(1)}%  empty ${none}`
  }
  const majority = Object.entries(truth.reduce<Record<number, number>>((m, l) => ((m[colors[l]!] = (m[colors[l]!] ?? 0) + stats.area[l]), m), {})).sort((a, b) => b[1] - a[1])[0][0]
  console.log('baseline (always biggest color):', score(() => Number(majority)))

  console.log('--- AI suggest (reference matching) ---')
  for (const mt of [0, 1, 2, 3, 5, 8]) for (const topK of [4, 12, 30])
    for (const temp of [0.05, 0.2]) {
      const best = matchRegions(rf, fRef.data, hist, valid, fArt.dim, swatchInts.length, count, geo, topK, temp, mt)
      console.log(`mutual ${mt} topK ${topK} temp ${temp}:`, score((l) => (best[l] >= 0 ? swatchInts[best[l]] : null)))
    }

  console.log('--- Suggest from fills (leave-out: seed a random fraction, predict the rest) ---')
  let seed = 12345
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
  for (const frac of [0.2, 0.4]) {
    for (const minSim of [0.3, 0.5, 0.7]) {
      let agg = { ok: 0, n: 0, empty: 0 }
      for (let rep = 0; rep < 20; rep++) {
        const seeds = new Map<number, number>(), test: number[] = []
        for (const l of truth) { if (rnd() < frac) seeds.set(l, colors[l]!); else test.push(l) }
        if (!seeds.size || !test.length) continue
        const found = propagateColors(rf, fArt.dim, count, seeds, test, minSim)
        for (const l of test) { agg.n++; const p = found.get(l); if (p == null) agg.empty++; else if (p === colors[l]) agg.ok++ }
      }
      console.log(`seed ${frac * 100}% minSim ${minSim}: precision-on-answered ${(100 * agg.ok / Math.max(1, agg.n - agg.empty)).toFixed(1)}%  overall ${(100 * agg.ok / agg.n).toFixed(1)}%  empty ${(100 * agg.empty / agg.n).toFixed(0)}%`)
    }
  }

  // ---- memory: does remembering your colors help? Same metric, same palette as above. ----
  const best0 = matchRegions(rf, fRef.data, hist, valid, fArt.dim, swatchInts.length, count, geo)
  const refMatch = (l: number) => (best0[l] >= 0 ? swatchInts[best0[l]] : null)
  const palette = swatchInts.map((color) => ({ color, share: 0 }))
  const snap = (c: number) => nearestSwatchColor(c, palette)
  const rng = makeRng(777)

  console.log('--- Memory, same drawing (leave-out: a fraction was colored earlier, predict the rest) ---')
  for (const frac of [0.1, 0.3]) {
    const splits = makeSplits(scene, frac, 20, rng)
    console.log(format(evaluate(`seed ${frac * 100}%: reference only`, scene, splits, () => refMatch)))
    for (const minSim of [0.5, 0.7]) {
      console.log(format(evaluate(`seed ${frac * 100}%: memory only (minSim ${minSim})`, scene, splits, (sp) => memoryPredictor(memoryFromScenes([{ ...scene, truth: [...sp.seeds.keys()] }]), scene, sp.test, minSim, snap))))
    }
    for (const win of [0.75, 0.85, 0.92]) {
      console.log(format(evaluate(`seed ${frac * 100}%: blend (memory wins >= ${win})`, scene, splits, (sp) => blendPredictor(memoryFromScenes([{ ...scene, truth: [...sp.seeds.keys()] }]), scene, sp.test, refMatch, win, snap))))
    }
  }

  console.log('--- Review simulation: suggestions accepted / corrected on a fraction, then predict the rest ---')
  for (const frac of [0.2, 0.4]) {
    const splits = makeSplits(scene, frac, 20, rng)
    const reviewed = (sp: { seeds: Map<number, number> }) => reviewMemory(scene, refMatch, sp.seeds.keys())
    console.log(format(evaluate(`review ${frac * 100}%: with source weights`, scene, splits, (sp) => blendPredictor(reviewed(sp), scene, sp.test, refMatch, MEMORY_WIN_SIM, snap))))
    console.log(format(evaluate(`review ${frac * 100}%: all examples equal`, scene, splits, (sp) => blendPredictor(withoutSources(reviewed(sp)), scene, sp.test, refMatch, MEMORY_WIN_SIM, snap))))
  }

  // Memory from OTHER finished drawings of the same palette: the honest test (no leak from this drawing).
  const others = (process.env.SCORE_MEMORY_PROJECTS ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  if (others.length > 0) {
    console.log('--- Memory from other drawings (' + others.length + ') ---')
    const scenes: Scene[] = []
    for (let i = 0; i < others.length; i++) scenes.push((await prepare(others[i], `m${i}`)).scene)
    const mem = memoryFromScenes(scenes.filter((x) => x.dim === scene.dim))
    const all = [{ seeds: new Map<number, number>(), test: truth }]
    console.log(format(evaluate('reference only', scene, all, () => refMatch)))
    for (const minSim of [0.5, 0.7]) console.log(format(evaluate(`memory only (minSim ${minSim})`, scene, all, (sp) => memoryPredictor(mem, scene, sp.test, minSim, snap))))
    for (const win of [0.75, 0.85, 0.92]) console.log(format(evaluate(`blend (memory wins >= ${win})`, scene, all, (sp) => blendPredictor(mem, scene, sp.test, refMatch, win, snap))))
  }
  expect(truth.length).toBeGreaterThan(0)
}, 900000)
