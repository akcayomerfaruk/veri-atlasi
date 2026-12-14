import { expect, type Page } from '@playwright/test'

const sampleCsv = 'grup,tutar,adet\nA,12,2\nB,25,3\nA,30,4\nB,25,5'

export function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

export function section(page: Page, name: string) {
  return page.getByRole('navigation').getByRole('button', { name, exact: true })
}

export function activeDataset(page: Page, name: string) {
  return button(page, `Veri setleri, etkin dosya ${name}`)
}

export async function upload(page: Page, name: string, csv = sampleCsv) {
  await page.locator('.active-file').click()
  await button(page, 'CSV yükle').click()
  const dialog = page.getByRole('dialog', { name: 'CSV yükle', exact: true })
  await dialog.locator('input[type=file]').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await expect(dialog).toBeHidden()
  await expect(activeDataset(page, name)).toBeEnabled()
}

export async function choose(page: Page, label: RegExp, value: string) {
  await page.getByRole('button', { name: label }).click()
  await page.getByRole('listbox').getByRole('option', { name: value, exact: true }).click()
}

export async function createNote(page: Page, title: string, text: string) {
  await button(page, 'Not al').click()
  const editor = page.getByRole('dialog', { name: 'Yeni not' })
  await editor.getByLabel('Başlık', { exact: true }).fill(title)
  await editor.getByLabel('Not', { exact: true }).fill(text)
  await editor.getByRole('button', { name: 'Notu kaydet', exact: true }).click()
  await expect(editor).toBeHidden()
}
