import { expect, test } from '@playwright/test'
import { clickCanvas, fixture } from './helpers'

test('autosaves in the browser and offers to restore after a reload', async ({ page }) => {
  await page.goto('/')
  await page.locator('label:has-text("Line art") input[type=file]').setInputFiles(fixture('lineart.png'))
  await expect(page.getByText(/\d+ regions/).first()).toBeVisible({ timeout: 30_000 })
  await clickCanvas(page, 0.27, 0.65)
  await page.locator('input[type=color]').first().fill('#ff0000')
  await page.waitForTimeout(3500) // autosave waits for a quiet moment

  await page.reload()
  await expect(page.getByText(/Autosaved project from/)).toBeVisible()
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText(/Project loaded/).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled() // the restored doc is the starting point
  await expect(page.getByText(/Autosaved project from/)).toHaveCount(0)
})
