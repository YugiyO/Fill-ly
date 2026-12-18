import { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))

export async function loadLineArt(page: Page) {
  await page.goto('/')
  await page.locator('label:has-text("Line art") input[type=file]').setInputFiles(fixture('lineart.png'))
  await expect(page.getByText(/\d+ regions/).first()).toBeVisible({ timeout: 30_000 })
}

export async function loadReference(page: Page) {
  await page.locator('input[type=file][title^="Add a reference"]').setInputFiles(fixture('reference.png'))
  await expect(page.getByText('Base colors')).toBeVisible({ timeout: 30_000 })
}

/** Click the canvas at fractional image coordinates. */
export async function clickCanvas(page: Page, fx: number, fy: number) {
  const box = await page.locator('canvas').first().boundingBox()
  if (!box) throw new Error('no canvas')
  await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
}

export async function exportVia(page: Page, menu: string, item: string | RegExp) {
  await page.locator(`button:has-text("${menu}")`).first().click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[role=menuitem]', { hasText: item }).first().click(),
  ])
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: await readFile(path) }
}
