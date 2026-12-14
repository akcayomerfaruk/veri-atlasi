import { expect, test } from '@playwright/test'
import { button, choose, createNote, section } from './support'

test('note search, scope and sorting combine without mutating saved notes', async ({ page }) => {
  await page.goto('/')
  await createNote(page, 'Bölge', 'İade sonuçları')
  await section(page, 'Sütunlar').click()
  await button(page, 'Şehir Kategorik').click()
  await createNote(page, 'Ankara', 'Kayıtlar')
  await section(page, 'Notlar').click()
  const titles = page.locator('.note-card strong')
  await expect(titles).toHaveText([
    'Ankara',
    'Bölge',
    'Şehir sütunuyla bire bir aynı',
    'Eksik yorumlar ve N/A işareti',
    'Yüksek tutarlı sipariş adayları',
    '2025 e-ticaret veri seti ön inceleme',
  ])
  await choose(page, /^Not sıralaması:/, 'Başlık Z–A')
  await expect(titles).toHaveText([
    'Yüksek tutarlı sipariş adayları',
    'Şehir sütunuyla bire bir aynı',
    'Eksik yorumlar ve N/A işareti',
    'Bölge',
    'Ankara',
    '2025 e-ticaret veri seti ön inceleme',
  ])
  const search = page.getByLabel('Notlarda ara')
  await search.fill('sehir')
  await expect(titles).toHaveText(['Şehir sütunuyla bire bir aynı', 'Ankara'])
  await search.fill('sonuclari')
  await expect(titles).toHaveText(['Bölge'])
  await choose(page, /^Kapsam filtresi:/, 'Şehir 1')
  await button(page, 'Filtreleri temizle').click()
  await expect(titles).toHaveText([
    'Yüksek tutarlı sipariş adayları',
    'Şehir sütunuyla bire bir aynı',
    'Eksik yorumlar ve N/A işareti',
    'Bölge',
    'Ankara',
    '2025 e-ticaret veri seti ön inceleme',
  ])
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page.locator('.note-card time').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('blank note warning clears on input and unchanged notes cannot be saved', async ({ page }) => {
  await page.goto('/')
  await section(page, 'Notlar').click()
  await button(page, 'Yeni not').click()
  await button(page, 'Notu kaydet').click()
  await expect(page.getByRole('alert')).toContainText('Kaydetmek için bir not yaz.')
  await page.getByLabel('Not', { exact: true }).fill('Kontrol')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await button(page, 'Notu kaydet').click()
  await page.getByRole('button', { name: /^Kontrol/ }).click()
  await expect(button(page, 'Notu kaydet')).toBeDisabled()
})

test('a stale tab must review newer changes before replacing or deleting a note', async ({ page, context }) => {
  await page.goto('/')
  await createNote(page, 'Analiz', 'İlk')
  const other = await context.newPage()
  await other.goto('/')
  for (const tab of [page, other]) {
    await section(tab, 'Notlar').click()
    await tab.getByRole('button', { name: /^Analiz/ }).click()
  }
  const text = page.getByLabel('Not', { exact: true })
  await text.fill('Taslak')
  await other.getByLabel('Not', { exact: true }).fill('Güncel içerik')
  await button(other, 'Notu kaydet').click()
  await expect(other.locator('.note-card', { hasText: 'Analiz' })).toContainText('Güncel içerik')
  await button(page, 'Notu kaydet').click()
  await page.getByText('Güncel notu aç').click()
  await expect(page.locator('.note-conflict')).toContainText('Güncel içerik')
  await button(page, 'Düzenlemeye dön').click()
  await expect(text).toHaveValue('Taslak')
  await button(page, 'Notu sil').click()
  await page.getByRole('dialog', { name: 'Not silinsin mi?' }).getByText('Notu sil', { exact: true }).click()
  await expect(button(page, 'Güncel notu sil')).toBeVisible()
  await button(page, 'Düzenlemeye dön').click()
  await button(page, 'Notu kaydet').click()
  await button(page, 'Üzerine yaz').click()
  await expect(page.locator('.note-card', { hasText: 'Analiz' })).toContainText('Taslak')
  await other.reload()
  await section(other, 'Notlar').click()
  await expect(other.locator('.note-card', { hasText: 'Analiz' })).toContainText('Taslak')
})

test('column notes round trip preserves scope, draft text and optional title', async ({ page }) => {
  await page.goto('/')
  await createNote(page, 'Genel', 'Tüm veri seti')
  await section(page, 'Sütunlar').click()
  await button(page, 'Şehir Kategorik').click()
  await button(page, 'Şehir notları (0)').click()
  await expect(page.getByText('Bu sütunda henüz not yok')).toBeVisible()
  await button(page, 'Yeni not').click()
  const body = page.getByLabel('Not', { exact: true })
  await expect(body).toBeFocused()
  await expect(button(page, 'Not kapsamı: Şehir')).toBeVisible()
  await body.fill('Dağılım\nİlk iki şehri incele.')
  await body.press('Control+Enter')
  await expect(page.locator('.note-card strong')).toHaveText(['Dağılım'])
  await expect(page.locator('.note-excerpt')).toHaveText('İlk iki şehri incele.')
  await button(page, 'Şehir sütununu incele').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('#column-detail-title')).toHaveText('Şehir')
  await button(page, 'Şehir notları (1)').click()
  await expect(page.locator('.note-card')).toHaveCount(1)
  await page.locator('.note-open').click()
  await expect(page.getByLabel('Başlık', { exact: true })).toHaveValue('')
  await expect(body).toHaveValue('Dağılım\nİlk iki şehri incele.')
  await body.press('Escape')
  await section(page, 'Genel bakış').click()
  await section(page, 'Notlar').click()
  await expect(page.locator('.note-card')).toHaveCount(6)
})

test('first column and long notes work on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await section(page, 'Sütunlar').click()
  await button(page, 'Sipariş No notları (0)').click()
  await button(page, 'Yeni not').click()
  await expect(button(page, 'Not kapsamı: Sipariş No')).toBeVisible()
  const body = page.getByLabel('Not', { exact: true })
  await body.fill('Uzun açıklama. '.repeat(250))
  expect(await body.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  await button(page, 'Notu kaydet').click()
  await button(page, 'Sipariş No sütununu incele').click()
  await expect(button(page, 'Sipariş No notları (1)')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
