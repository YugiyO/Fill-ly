import type { PsdLayout } from '../core/exportActions'
import { MenuBar } from './MenuBar'

interface Props {
  status: string
  hasRegions: boolean
  hasReference: boolean
  hasPalette: boolean
  onSaveProject: () => void
  onLoadProject: () => void
  onExportPng: (withLines: boolean) => void
  onExportPsd: (layout: PsdLayout) => void
  onPaletteHex: () => void
  onPalettePng: () => void
  onPaletteAse: () => void
  onReferenceColors: () => void
  onImportPalette: () => void
}

/** The Project and Export menus. */
export function AppMenuBar(p: Props) {
  const noRegions = !p.hasRegions
  return (
    <MenuBar
      status={p.status}
      menus={[
        {
          label: 'Project',
          items: [
            { label: 'Save project', disabled: noRegions, onClick: p.onSaveProject, title: 'Save images, settings, colors, groups and scribbles to a JSON file' },
            { label: 'Load project...', onClick: p.onLoadProject },
          ],
        },
        {
          label: 'Import',
          items: [{ label: 'Palette (hex list)...', onClick: p.onImportPalette, title: 'Add colors from a text file with one hex code per line (like the exported palette) to the Base colors' }],
        },
        {
          label: 'Export',
          items: [
            { label: 'Fill layer (PNG)', disabled: noRegions, onClick: () => p.onExportPng(false) },
            { label: 'Composite (PNG)', disabled: noRegions, onClick: () => p.onExportPng(true) },
            { label: 'Layered PSD (one color layer)', disabled: noRegions, onClick: () => p.onExportPsd('one'), title: 'All flat colors on one layer under the line art (Multiply)' },
            { label: 'Layered PSD (layer per color)', disabled: noRegions, onClick: () => p.onExportPsd('color'), title: 'One layer for each filled color, under the line art (Multiply)' },
            { label: 'Layered PSD (layer per region)', disabled: noRegions, onClick: () => p.onExportPsd('region'), title: 'One layer for each filled region (merged regions are one layer), under the line art' },
            'separator',
            { label: 'Palette (hex list)', disabled: !p.hasPalette, onClick: p.onPaletteHex },
            { label: 'Palette (PNG)', disabled: !p.hasPalette, onClick: p.onPalettePng },
            { label: 'Palette (.ase, for Procreate / Adobe)', disabled: !p.hasPalette, onClick: p.onPaletteAse, title: 'Adobe Swatch Exchange file. In Procreate: Palettes > New from file.' },
            { label: 'All reference colors (hex + count)', disabled: !p.hasReference, onClick: p.onReferenceColors },
          ],
        },
      ]}
    />
  )
}
