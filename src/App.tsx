import { useMemo, useRef, useState } from 'react'
import { SaveBadge } from './components/SaveBadge'
import { AppMenuBar } from './components/AppMenuBar'
import { CanvasColumn } from './components/columns/CanvasColumn'
import { ControlsColumn } from './components/columns/ControlsColumn'
import { ReferenceColumn } from './components/columns/ReferenceColumn'
import { RegionsColumn } from './components/columns/RegionsColumn'
import { autoGroupByColor } from './core/autoGroup'
import type { Doc } from './core/doc'
import * as ops from './core/docOps'
import { downloadBlob, downloadText } from './core/download'
import { buildAse } from './core/exportAse'
import { exportPng, exportPsd, type ExportSource } from './core/exportActions'
import { exportSwatchPng } from './core/exportPalette'
import { readDataUrl, toImageData } from './core/images'
import { toHex } from './core/color'
import { uniqueColors } from './core/extractPalette'
import { parsePaletteText } from './core/paletteImport'
import { docFromJson, docToJson, serializeProject } from './core/project'
import { pickProjectFile, writeProject, type ProjectHandle } from './core/projectFile'
import { loadProjectFile } from './core/projectIO'
import { useAutosave } from './hooks/useAutosave'
import { useDetection } from './hooks/useDetection'
import { useDocument } from './hooks/useDocument'
import { useEditor } from './hooks/useEditor'
import { useReferences } from './hooks/useReferences'
import { useRegions } from './hooks/useRegions'
import { useRegionViews } from './hooks/useRegionViews'
import { useSuggestions } from './hooks/useSuggestions'

/** Wires the hooks (state and workers) to the four columns: regions, canvas, controls, references. */
function App() {
  const [lineArt, setLineArt] = useState<ImageData | null>(null)
  const [lineArtSrc, setLineArtSrc] = useState<string | null>(null) // original file as a data URL, kept for Save project
  const detection = useDetection()
  const { regions, busy, clear: clearRegions } = useRegions(lineArt, detection)
  const refs = useReferences() // reference images (one per character); the active one drives the palette
  const reference = refs.active?.image ?? null

  const docState = useDocument()
  const { doc, commit, change } = docState
  const [autoGroup, setAutoGroup] = useState(true)
  const { effective, inactive, stats, partArea } = useRegionViews(regions, lineArt, doc)
  const suggestions = useSuggestions({ document: docState, lineArt, regions, effective, stats, inactive, autoGroup, refs })
  const shown = useMemo(() => ops.shownColors(doc, suggestions.suggestions), [doc, suggestions.suggestions])
  const editor = useEditor({ document: docState, shown, stats, inactive, autoGroup })
  const [showAll, setShowAll] = useState(true)
  const [showNumbers, setShowNumbers] = useState(true)

  // ---- project files ----
  const [pendingDoc, setPendingDoc] = useState<{ doc: Doc; regionCount: number } | null>(null) // from Load project, applied once regions are found
  const [projectNote, setProjectNote] = useState('')
  const loadInput = useRef<HTMLInputElement>(null) // hidden file input behind Project > Load project
  const linked = useRef<ProjectHandle | null>(null) // the project file opened with write access: autosave writes back to it
  const [linkedName, setLinkedName] = useState<string | undefined>() // shown in the save badge
  const paletteInput = useRef<HTMLInputElement>(null) // hidden file input behind Import > Palette

  // New region map (a slider moved, or a new image): keep what we can by overlap with the previous map.
  // Reset during render rather than in an effect, so no frame shows stale ids.
  const [prevRegions, setPrevRegions] = useState(regions)
  if (prevRegions !== regions) {
    setPrevRegions(regions)
    // A loaded project brings its own document, if the same regions were found again.
    const loaded = regions && pendingDoc && pendingDoc.regionCount === regions.count ? pendingDoc.doc : null
    if (regions && pendingDoc) {
      setPendingDoc(null)
      setProjectNote(loaded ? 'Project loaded.' : 'Project loaded, but different regions were found, so colors and groups were not restored.')
    }
    docState.reset(loaded ?? ops.carryDoc(prevRegions?.extended ?? null, regions, doc, autoGroup))
    editor.reset()
    suggestions.clear()
  }

  const onAutoGroup = (on: boolean) => {
    setAutoGroup(on)
    if (on) commit({ ...doc, groups: autoGroupByColor(doc.groups, ops.maskIds(doc.colors, inactive), undefined, ops.folderPart(doc.folders)) })
  }
  const removeReference = (id: number) => {
    change(ops.dropReference(doc, id))
    refs.remove(id)
  }

  // ---- loading and saving ----
  const loadFile = async (file: File) => {
    clearRegions() // new image: start with a clean color table
    detection.setStrokes([])
    readDataUrl(file).then(setLineArtSrc)
    setLineArt(await toImageData(file))
  }
  const projectText = () => {
    if (!lineArtSrc || !regions) return null
    return serializeProject({
      app: 'lineart-colorizer',
      version: 1,
      lineArt: lineArtSrc,
      reference: refs.active?.src ?? null,
      references: refs.toSave(),
      activeReference: refs.activeId ?? undefined,
      regionCount: regions.count,
      settings: { ...detection.snapshot(), autoGroup },
      strokes: detection.strokes,
      doc: docToJson(doc),
      palette: refs.palette.snapshot(),
    })
  }
  const saveProject = () => {
    const text = projectText()
    if (!text) return
    downloadText(text, 'lineart-project.json')
    setProjectNote('Project saved.')
  }
  const loadProject = async (file: File) => {
    linked.current = null // a plain file has no handle; openProject sets it after
    setLinkedName(undefined)
    try {
      const { project: p, lineArt: art, references, activeReference } = await loadProjectFile(file)
      clearRegions()
      setPendingDoc({ doc: docFromJson(p.doc), regionCount: p.regionCount })
      detection.restore(p.settings, p.strokes ?? [])
      setAutoGroup(p.settings.autoGroup)
      refs.load(references, activeReference)
      setLineArtSrc(p.lineArt)
      setLineArt(art)
      setProjectNote('Loading project...')
    } catch (e) {
      setProjectNote(e instanceof Error ? e.message : 'Could not load the project.')
    }
  }
  // Autosave to this browser (IndexedDB), a moment after each change; not while a loaded project is still being applied.
  const autosave = useAutosave(
    () => (pendingDoc ? null : projectText()),
    [doc, regions, lineArtSrc, autoGroup, detection.strokes, refs.list, refs.activeId, refs.palette.groups, refs.palette.deleted, refs.palette.opts, pendingDoc],
    async (text) => {
      const h = linked.current
      if (!h) return null
      const ok = await writeProject(h, text).catch(() => false)
      setProjectNote(ok ? `Autosaved to ${h.name}.` : `Cannot write to ${h.name}: permission lost. Load the project again.`)
      return ok
    },
  )
  const openProject = async () => {
    const picked = await pickProjectFile()
    if (!picked) { if (!('showOpenFilePicker' in window)) loadInput.current?.click(); return }
    await loadProject(picked.file)
    linked.current = picked.handle
    setLinkedName(picked.handle?.name)
    if (picked.handle) setProjectNote(`Loading project... autosave will write back to ${picked.handle.name}.`)
  }
  const restoreAutosave = () => {
    const text = autosave.take()
    linked.current = null
    if (text) loadProject(new File([text], 'autosave.json', { type: 'application/json' }))
  }
  const importPalette = async (file: File) => {
    const colors = parsePaletteText(await file.text())
    if (colors.length === 0) { setProjectNote('No colors found. Use one hex code per line, like #ff8800.'); return }
    refs.palette.addMany('base', colors)
    setProjectNote(`Imported ${colors.length} color${colors.length === 1 ? '' : 's'} into Base colors.`)
  }

  // ---- exporting ----
  const exportSource = (): ExportSource | null =>
    lineArt && regions ? { lineArt, regions: effective ?? regions.extended, shown, doc } : null
  const activeColors = refs.palette.active.map((s) => s.color)
  const exportAllColors = () => {
    if (!reference) return
    const lines = uniqueColors(reference.data).map((u) => `${toHex(u.color)}\t${u.count}`)
    downloadText(lines.join('\n'), 'reference-colors.txt')
  }

  return (
    <div style={{ padding: 16, display: 'grid', gap: 12, fontSize: 14 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' }}>
      <h1 style={{ margin: 0, fontSize: 20, letterSpacing: 0.3 }} title="Fill-ly: flat base colors for line art">Fill-ly</h1>
      <AppMenuBar
        status={projectNote}
        hasRegions={!!regions}
        hasReference={!!reference}
        hasPalette={activeColors.length > 0}
        onSaveProject={saveProject}
        onLoadProject={openProject}
        onExportPng={(withLines) => { const src = exportSource(); if (src) exportPng(src, withLines) }}
        onExportPsd={(layout) => { const src = exportSource(); if (src) exportPsd(src, layout) }}
        onPaletteHex={() => downloadText(activeColors.map(toHex).join('\n'), 'palette.txt')}
        onPalettePng={() => exportSwatchPng(refs.palette.active)}
        onPaletteAse={() => downloadBlob(new Blob([buildAse(activeColors)], { type: 'application/octet-stream' }), 'palette.ase')}
        onReferenceColors={exportAllColors}
        onImportPalette={() => paletteInput.current?.click()}
      />
      </div>
      <SaveBadge state={autosave.state} file={linkedName} />
      {autosave.found && (
        <div role="status" style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 10px', border: '1px solid #4c8dff', borderRadius: 6 }}>
          <span>Autosaved project from {new Date(autosave.found.savedAt).toLocaleString()} found in this browser.</span>
          <button onClick={restoreAutosave}>Restore</button>
          <button onClick={autosave.discard}>Discard</button>
        </div>
      )}
      <input
        ref={paletteInput}
        type="file"
        accept=".txt,.csv,text/plain"
        hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) importPalette(f); e.target.value = '' }}
      />
      <input
        ref={loadInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) loadProject(f); e.target.value = '' }}
      />
      <div style={{ display: 'grid', gridTemplateColumns: (stats ? '300px ' : '') + 'minmax(0, 2fr) 220px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        {stats && <RegionsColumn stats={stats} shown={shown} document={docState} editor={editor} references={refs.list} partArea={partArea} />}
        <CanvasColumn
          lineArt={lineArt} regions={regions} effective={effective} stats={stats} shown={shown}
          document={docState} editor={editor} detection={detection}
          showAll={showAll} showNumbers={showNumbers} onLoadFile={loadFile}
        />
        <ControlsColumn
          detection={detection} editor={editor} suggestions={suggestions}
          showAll={showAll} onShowAll={setShowAll} showNumbers={showNumbers} onShowNumbers={setShowNumbers}
          busy={busy} regionCount={regions ? regions.count : null}
          autoGroup={autoGroup} onAutoGroup={onAutoGroup} hasReference={refs.list.length > 0}
        />
        <ReferenceColumn refs={refs} onPick={editor.pickFromReference} onRemoveReference={removeReference} />
      </div>
    </div>
  )
}

export default App

