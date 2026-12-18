import { expect, test } from '@playwright/test'
import { clickCanvas, loadLineArt } from './helpers'

// A stand-in for the File System Access API: the picker returns a handle whose writes are recorded.
test('autosave writes back to the project file opened with write access', async ({ page }) => {
  await loadLineArt(page)
  // Make a project file with the app itself, then reopen it through the fake picker.
  const text = await (async () => {
    await page.locator('button:has-text("Project")').first().click()
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[role=menuitem]', { hasText: /Save project/ }).first().click()])
    return (await import('node:fs/promises')).readFile(await dl.path(), 'utf8')
  })()
  await page.evaluate((t) => {
    const w = window as unknown as { __writes: string[]; showOpenFilePicker: unknown }
    w.__writes = []
    w.showOpenFilePicker = async () => [{
      name: 'mine.json',
      getFile: async () => new File([t], 'mine.json', { type: 'application/json' }),
      requestPermission: async () => 'granted',
      queryPermission: async () => 'granted',
      createWritable: async () => { let buf = ''; return { write: async (d: string) => { buf += d }, close: async () => { w.__writes.push(buf) } } },
    }]
  }, text)
  await page.locator('button:has-text("Project")').first().click()
  await page.locator('[role=menuitem]', { hasText: /Load project/ }).first().click()
  await expect(page.getByText(/Project loaded/).first()).toBeVisible({ timeout: 30_000 })
  await clickCanvas(page, 0.27, 0.65)
  await page.locator('input[type=color]').first().fill('#ff0000')
  await expect(page.getByLabel('Autosave status')).toContainText('Saved', { timeout: 10_000 })
  await expect(page.getByText(/Autosaved to mine.json/)).toBeVisible()
  const writes = await page.evaluate(() => (window as unknown as { __writes: string[] }).__writes)
  expect(writes.length).toBeGreaterThan(0)
  expect(JSON.parse(writes[writes.length - 1]).doc.colors.some((c: number | null) => c !== null && c !== 0)).toBe(true)
})

test('no restore offer after a reload when the project file already has the autosave', async ({ page }) => {
  await loadLineArt(page)
  await page.locator('button:has-text("Project")').first().click()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[role=menuitem]', { hasText: /Save project/ }).first().click()])
  const text = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8')
  await page.addInitScript((t) => {
    ;(window as unknown as { showOpenFilePicker: unknown }).showOpenFilePicker = async () => [{
      name: 'mine.json', getFile: async () => new File([t], 'mine.json'), requestPermission: async () => 'granted',
      queryPermission: async () => 'granted', createWritable: async () => ({ write: async () => {}, close: async () => {} }),
    }]
  }, text)
  await page.reload()
  await page.locator('button:has-text("Project")').first().click()
  await page.locator('[role=menuitem]', { hasText: /Load project/ }).first().click()
  await expect(page.getByText(/Project loaded/).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByLabel('Autosave status')).toContainText('Saved', { timeout: 10_000 })
  await page.reload()
  await page.waitForTimeout(1000)
  await expect(page.getByText(/Autosaved project from/)).toHaveCount(0)
})
