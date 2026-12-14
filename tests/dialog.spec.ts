import { expect, test, type Locator, type Page } from '@playwright/test'
import { activeDataset, button, createNote, section, upload } from './support'

test('all dialogs restore keyboard focus, including nested confirmation', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'pencere.csv')
  const tableColumns = page.locator('.preview-panel').getByRole('button', { name: 'Sütunlar', exact: true })
  const openers = [
    [button(page, 'Filtre ekle'), 'Önizleme filtresi'],
    [tableColumns, 'Görünen sütunlar'],
    [button(page, 'Not al'), 'Yeni not'],
    [activeDataset(page, 'pencere.csv'), 'Tüm veri setleri'],
  ] as const
  for (const [opener, name] of openers) {
    await opener.press('Enter')
    const dialog = page.getByRole('dialog', { name, exact: true })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Paneli kapat' })).toBeEnabled()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  }

  await createNote(page, 'Veri seti silme testi', 'Silmeden önce kaydetme bildirimi görünmeli.')
  await activeDataset(page, 'pencere.csv').press('Enter')
  const library = page.getByRole('dialog', { name: 'Tüm veri setleri' })
  await button(page, 'pencere.csv işlemleri').click()
  const deleteButton = library.getByRole('button', { name: 'pencere.csv veri setini sil', exact: true })
  await expect(deleteButton).toBeEnabled()
  await deleteButton.press('Enter')
  const confirmation = page.getByRole('dialog', { name: 'Veri seti silinsin mi?' })
  await expect(confirmation).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(confirmation).toBeHidden()
  const actions = button(page, 'pencere.csv işlemleri')
  await expect(actions).toBeFocused()
  await actions.press('Enter')
  await expect(library.getByText('Veri seti silindi', { exact: true })).toHaveCount(0)
  await deleteButton.press('Enter')
  const toast = page.locator('.success-toast-region:popover-open .success-toast')
  await expectActiveToast(toast, 'Kaydedildi')
  await confirmation.getByRole('button', { name: 'Veri setini sil', exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(library.getByRole('button', { name: 'Paneli kapat' })).toBeFocused()
  const notification = library.getByRole('status').filter({ hasText: 'Veri seti silindi' })
  await expect(notification.getByText('Veri seti silindi', { exact: true })).toBeVisible()
  await expect(toast).toHaveCount(1)
  await expect(toast).toHaveText('Veri seti silindi')
  await expect.poll(() => toast.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    const center = x + width / 2
    return height > 0 && y >= 0 && y < 40 && Math.abs(center - innerWidth / 2) < 2
  })).toBe(true)
  const animation = await toast.evaluateHandle((element) => element.getAnimations()[0])
  await expect.poll(() => animation.evaluate((running) => Number(running.currentTime))).toBeGreaterThan(500)
  const bounds = await toast.boundingBox()
  if (!bounds) throw new Error('The deletion notification must be rendered')
  const screenshot = await page.screenshot({
    clip: { x: Math.round(bounds.x + 8), y: Math.round(bounds.y + 15), width: 1, height: 1 },
    scale: 'css',
  })
  const isAboveBackdrop = await toast.evaluate(async (element, imageData) => {
    // Compare a plain area of the toast with its background color. The backdrop would darken it.
    const image = new Image()
    image.src = 'data:image/png;base64,' + imageData
    await image.decode()
    const context = document.createElement('canvas').getContext('2d')!
    context.drawImage(image, 0, 0)
    const pixel = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
    const background = getComputedStyle(element).backgroundColor.match(/\d+/g)?.slice(0, 3).map(Number)
    return pixel.every((channel, index) => channel === background?.[index])
  }, screenshot.toString('base64'))
  expect(isAboveBackdrop).toBe(true)
  const elapsed = await animation.evaluate((running) => Number(running.currentTime))
  await library.getByRole('button', { name: 'Paneli kapat' }).click()
  await expect(library).toBeHidden()
  await expect(toast).toBeVisible()
  expect(await toast.evaluate((element, running) => element.getAnimations().includes(running), animation)).toBe(true)
  expect(await animation.evaluate((running) => Number(running.currentTime))).toBeGreaterThanOrEqual(elapsed)
  await animation.dispose()
  await expectToastToContinueAcrossSection(page, toast, 'Sütunlar')
})

test('dirty notes warn before reload and stay open when leaving is canceled', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Not al').click()
  const editor = page.getByRole('dialog', { name: 'Yeni not' })
  const field = editor.getByLabel('Not', { exact: true })
  await field.fill('Kaydedilmemiş içerik')

  const [warning] = await Promise.all([
    page.waitForEvent('dialog', { timeout: 5000 }),
    page.evaluate(() => { window.setTimeout(() => window.location.reload(), 0) }),
  ])
  expect(warning.type()).toBe('beforeunload')
  await warning.dismiss()
  await expect(field).toHaveValue('Kaydedilmemiş içerik')

  await page.keyboard.press('Escape')
  const confirmation = page.getByRole('dialog', { name: 'Değişiklikler atılsın mı?' })
  await expect(confirmation).toBeVisible()
  await expect.poll(() => confirmation.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return Math.abs(x + width / 2 - innerWidth / 2) < 2 && Math.abs(y + height / 2 - innerHeight / 2) < 2
  })).toBe(true)
  await confirmation.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(confirmation).toBeHidden()
  await expect(field).toHaveValue('Kaydedilmemiş içerik')
  await page.keyboard.press('Escape')
  await confirmation.getByRole('button', { name: 'Değişiklikleri at' }).click()
  await expect(editor).toBeHidden()
  await expect(button(page, 'Not al')).toBeFocused()
  await page.reload()
  await expect(button(page, 'Not al')).toBeEnabled()
})

test('a select box stays below its trigger inside an animated dialog on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 430 })
  await page.goto('/')
  await button(page, 'Not al').click()
  const editor = page.getByRole('dialog', { name: 'Yeni not' })
  const scope = editor.getByRole('button', { name: /^Not kapsamı:/ })
  await scope.press('Enter')
  await expect(editor.getByRole('listbox')).toBeVisible()
  await expect.poll(() => scope.evaluate((trigger) => {
    const menu = trigger.parentElement?.querySelector('.picker-popover:popover-open')
    if (!menu) return false
    const anchor = trigger.getBoundingClientRect()
    const bounds = menu.getBoundingClientRect()
    return Math.abs(bounds.top - anchor.bottom - 6) < 1 && bounds.bottom <= innerHeight
  })).toBe(true)

  await page.keyboard.press('Escape')
  await expect(editor).toBeVisible()
  await expect(scope).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
})

test('note deletion replaces the save notification and starts its own three-second lifetime', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 })
  await page.goto('/')
  await createNote(page, 'Deneme notu', 'Saklanan içerik')
  const feedback = page.getByRole('status').filter({ hasText: 'Kaydedildi' })
  await expect(feedback).toBeVisible()
  await section(page, 'Notlar').click()
  const note = page.getByRole('button', { name: /^Deneme notu/ })
  await note.click()
  const editor = page.getByRole('dialog', { name: 'Notu düzenle' })
  const deleteButton = editor.getByRole('button', { name: 'Notu sil', exact: true })
  const confirmation = page.getByRole('dialog', { name: 'Not silinsin mi?' })
  await editor.getByLabel('Not', { exact: true }).fill('Henüz kaydedilmemiş içerik')
  await deleteButton.press('Enter')
  await expect(confirmation).toBeVisible()
  await expect.poll(() => confirmation.evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    return Math.abs(bounds.x + bounds.width / 2 - innerWidth / 2) < 2 &&
      Math.abs(bounds.y + bounds.height / 2 - innerHeight / 2) < 2
  })).toBe(true)

  await confirmation.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(confirmation).toBeHidden()
  await expect(deleteButton).toBeFocused()
  await expect(editor.getByLabel('Not', { exact: true })).toHaveValue('Henüz kaydedilmemiş içerik')
  await expect(page.getByText('Not silindi.', { exact: true })).toHaveCount(0)
  await deleteButton.press('Enter')
  const toast = page.locator('.success-toast-region:popover-open .success-toast')
  await expectActiveToast(toast, 'Kaydedildi')
  await confirmation.getByRole('button', { name: 'Notu sil', exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(editor).toBeHidden()
  const deleted = page.getByRole('status').filter({ hasText: 'Not silindi.' })
  await expect(deleted).toBeVisible()
  await expect(toast).toHaveCount(1)
  await expect(toast).toHaveText('Not silindi.')
  await expect.poll(() => toast.evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    return bounds.top >= 0 && bounds.top < 40 &&
      Math.abs(bounds.x + bounds.width / 2 - innerWidth / 2) < 2
  })).toBe(true)
  await expect(note).toHaveCount(0)
  await expectToastToContinueAcrossSection(page, toast, 'Sütunlar')

  await page.reload()
  await section(page, 'Notlar').click()
  await expect(note).toHaveCount(0)
})

test('dataset deletion replaces the note deletion notification with a fresh lifetime', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'bildirim.csv')
  await createNote(page, 'Deneme notu', 'Önce notu, sonra veri setini sil.')
  await section(page, 'Notlar').click()
  await page.getByRole('button', { name: /^Deneme notu/ }).click()
  await page.getByRole('dialog', { name: 'Notu düzenle' }).getByRole('button', { name: 'Notu sil', exact: true }).click()
  const noteConfirmation = page.getByRole('dialog', { name: 'Not silinsin mi?' })
  await noteConfirmation.getByRole('button', { name: 'Notu sil', exact: true }).click()

  const toast = page.locator('.success-toast-region:popover-open .success-toast')
  await expect(toast).toHaveText('Not silindi.')
  await activeDataset(page, 'bildirim.csv').click()
  const library = page.getByRole('dialog', { name: 'Tüm veri setleri' })
  await button(page, 'bildirim.csv işlemleri').click()
  await library.getByRole('button', { name: 'bildirim.csv veri setini sil', exact: true }).click()
  const datasetConfirmation = page.getByRole('dialog', { name: 'Veri seti silinsin mi?' })
  await expectActiveToast(toast, 'Not silindi.')
  await datasetConfirmation.getByRole('button', { name: 'Veri setini sil', exact: true }).click()

  await expect(toast).toHaveCount(1)
  await expect(toast).toHaveText('Veri seti silindi')
  await library.getByRole('button', { name: 'Paneli kapat' }).click()
  await expectToastToContinueAcrossSection(page, toast, 'Sütunlar')
})

test('switching sections does not restart the note save notification', async ({ page }) => {
  await page.goto('/')
  await createNote(page, 'Bildirim testi', 'Sekme değişince animasyon devam etmeli.')
  const toast = page.locator('.success-toast-region:popover-open .success-toast')
  await expect(toast).toHaveText('Kaydedildi')
  await expectToastToContinueAcrossSection(page, toast, 'Sütunlar')
})

test('reduced motion shows the success notification without animation for three seconds', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  await page.goto('/')
  await createNote(page, 'Azaltılmış hareket', 'Bildirim animasyonsuz görünmeli.')

  const toast = page.locator('.success-toast-region:popover-open .success-toast')
  await expect(toast).toHaveText('Kaydedildi')
  await expect(toast).toBeVisible()
  expect(await toast.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0)

  await page.clock.runFor(2999)
  await expect(toast).toBeVisible()
  await page.clock.runFor(1)
  await expect(toast).toHaveCount(0)
})

async function expectActiveToast(toast: Locator, message: string) {
  await expect(toast).toHaveText(message)
  // Let the old timer advance enough to detect a replacement that closes early.
  await expect.poll(() => toast.evaluate((element) => Number(element.getAnimations()[0]?.currentTime))).toBeGreaterThan(800)
  await expect(toast).toBeVisible()
}

async function expectToastToContinueAcrossSection(page: Page, toast: Locator, nextSection: string) {
  await expect(toast).toBeVisible()
  const animations = await toast.evaluateHandle((element) => element.getAnimations({ subtree: true }))
  await expect.poll(() => animations.evaluate((running) =>
    running.some((animation) => animation.playState === 'running' && Number(animation.currentTime) > 500),
  )).toBe(true)
  const elapsed = await animations.evaluate((running) => running.map((animation) => Number(animation.currentTime)))
  const lifetime = await toast.evaluateHandle((element) => {
    const start = element.getAnimations()[0]?.startTime
    const region = element.parentElement
    if (typeof start !== 'number' || !region) throw new Error('Toast animation has not started')

    // Measure from the original animation start, even when the panel has already closed.
    const dismissedAfter = new Promise<number | null>((resolve) => {
      const observer = new MutationObserver(() => {
        if (region.contains(element)) return
        observer.disconnect()
        window.clearTimeout(deadline)
        resolve(performance.now() - start)
      })
      const deadline = window.setTimeout(() => {
        observer.disconnect()
        resolve(null)
      }, Math.max(0, start + 3250 - performance.now()))
      observer.observe(region, { childList: true })
    })
    return { dismissedAfter }
  })

  await section(page, nextSection).click()
  await expect(page.getByRole('heading', { name: nextSection, exact: true, level: 1 })).toBeVisible()
  await expect(toast).toBeVisible()
  expect(await toast.evaluate((element, previouslyRunning) => {
    const current = element.getAnimations({ subtree: true })
    return current.length === previouslyRunning.length && previouslyRunning.every((animation) => current.includes(animation))
  }, animations)).toBe(true)
  expect(await animations.evaluate((running, before) =>
    running.every((animation, index) => Number(animation.currentTime) >= before[index]),
  elapsed)).toBe(true)
  const dismissedAfter = await lifetime.evaluate((measurement) => measurement.dismissedAfter)
  expect(dismissedAfter, 'Toast must disappear on its original schedule').not.toBeNull()
  expect(dismissedAfter).toBeGreaterThanOrEqual(2800)
  expect(dismissedAfter).toBeLessThanOrEqual(3250)
  await expect(toast).toBeHidden()
  await lifetime.dispose()
  await animations.dispose()
}
