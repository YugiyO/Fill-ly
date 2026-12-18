import { expect, test } from '@playwright/test'
import { clickCanvas, loadLineArt } from './helpers'

test.beforeEach(async ({ page }) => loadLineArt(page))

test('detects regions and edits with undo/redo', async ({ page }) => {
  await clickCanvas(page, 0.27, 0.65) // inside the big circle
  await expect(page.getByText(/\d+ selected/)).toBeVisible()
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await page.locator('input[type=color]').first().fill('#ff0000')
  await expect(undo).toBeEnabled()
  await page.keyboard.press('Control+z')
  await expect(undo).toBeDisabled()
  await page.keyboard.press('Control+Shift+z')
  await expect(undo).toBeEnabled()
})

test('select all and deselect shortcuts', async ({ page }) => {
  await page.keyboard.press('Control+a')
  await expect(page.getByText(/\d+ selected/)).toBeVisible()
  await page.keyboard.press('Control+d')
  await expect(page.getByText(/\d+ selected/)).toHaveCount(0)
})

test('threshold slider re-detects and zoom works', async ({ page }) => {
  const regions = page.getByText(/\d+ regions/).first()
  const before = await regions.textContent()
  await page.locator('input[type=range]').first().fill('120')
  await expect(regions).not.toHaveText(before!)
  await page.locator('button[title="Zoom in"]').click()
  await expect(page.getByText(/\d+%/).first()).toBeVisible()
})

test('shift-click in the region list selects the rows between', async ({ page }) => {
  const rows = page.locator('[data-region]')
  const n = await rows.count()
  expect(n).toBeGreaterThanOrEqual(4)
  await rows.nth(0).click()
  await expect(page.getByText('1 selected')).toBeVisible()
  await rows.nth(3).click({ modifiers: ['Shift'] })
  await expect(page.getByText('4 selected')).toBeVisible()
  await rows.nth(1).click({ modifiers: ['Shift'] }) // the anchor stays on the first click
  await expect(page.getByText('2 selected')).toBeVisible()
})
