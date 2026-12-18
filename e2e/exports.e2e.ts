import { expect, test } from '@playwright/test'
import { exportVia, loadLineArt, loadReference } from './helpers'

test.beforeEach(async ({ page }) => {
  await loadLineArt(page)
  await loadReference(page)
})

test('exports valid files', async ({ page }) => {
  const png = await exportVia(page, 'Export', 'Composite (PNG)')
  expect([...png.bytes.subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47])
  const psd = await exportVia(page, 'Export', 'Layered PSD (one color layer)')
  expect(psd.bytes.subarray(0, 4).toString()).toBe('8BPS')
  const ase = await exportVia(page, 'Export', 'Palette (.ase')
  expect(ase.bytes.subarray(0, 4).toString()).toBe('ASEF')
  const hex = await exportVia(page, 'Export', 'Palette (hex list)')
  expect(hex.bytes.toString()).toMatch(/#?[0-9a-fA-F]{6}/)
})

test('project save and load roundtrip', async ({ page }) => {
  const proj = await exportVia(page, 'Project', 'Save project')
  expect(() => JSON.parse(proj.bytes.toString())).not.toThrow()
  await page.reload()
  await page.locator('input[hidden][type=file][accept*="json"]').setInputFiles({
    name: proj.name, mimeType: 'application/json', buffer: proj.bytes,
  })
  await expect(page.getByText(/Project loaded/)).toBeVisible({ timeout: 30_000 })
})

test('import palette adds swatches', async ({ page }) => {
  const swatches = page.locator('button[draggable=true]')
  const before = await swatches.count()
  await page.locator('button:has-text("Import")').first().click()
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator('[role=menuitem]', { hasText: 'Palette (hex list)' }).click(),
  ])
  await chooser.setFiles({ name: 'p.txt', mimeType: 'text/plain', buffer: Buffer.from('#123456\n#abcdef\n#fedcba\n') })
  await expect(swatches).not.toHaveCount(before)
})
