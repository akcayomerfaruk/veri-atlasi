import { expect, test } from '@playwright/test'
import { demo } from '../src/data/demo'
import { parseCsv } from '../src/data/csv'
import { dateKey } from '../src/data/columnTypes'
import { describeNumericDistribution } from '../src/data/exploration'
import { cumulativeCount, frequencies, groupCategories, timelineBins } from '../src/data/chartData'
import { activeDataset, button, choose, createNote, section, upload } from './support'

test('types preserve identifiers, date validity, integer bins and exact cumulative counts', () => {
  const dataset = parseCsv('id;gün;sayı;oran;grup;boş;yorum\n' + Array.from({length: 33}, (_, i) =>
    [String(i).padStart(3, '0'), '29.02.2024', i, i / 5, 'ABC'[i % 3], '', 'Bir cümle ' + i].join(';')).join('\n'), 'test', 'test.csv')
  expect(dataset.columns.map(c => c.kind)).toEqual(['id', 'date', 'number', 'number', 'category', 'empty', 'text'])
  expect(timelineBins([{label: '2024-02-28', count: 1}, {label: '2024-03-01', count: 2}], false)[1])
    .toEqual({ label: '2024-02-29', count: 0 })
  expect(dateKey('2023-02-29')).toBeNull()
  expect(dateKey('29.02.2024')).toBe('2024-02-29')
  const numeric = describeNumericDistribution(dataset, 2)!
  expect(numeric.bars[0]).toEqual({ label: '0–2', count: 3 })
  expect(numeric.bars.at(-1)).toEqual({ label: '30–32', count: 3 })
  expect(cumulativeCount(numeric.values, 16)).toBe(17)
  expect(dataset.columns[3].bars.reduce((n, b) => n + b.count, 0)).toBe(33)
  expect(groupCategories(Array.from({ length: 10 }, (_, i) => ({ label: String(i), count: 1 }))).groups).toHaveLength(10)
})

test('manual types survive reopening with notes and can revert to inferred types', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'türler.csv')
  await createNote(page, 'Koru', 'Test notu')
  await section(page, 'Sütunlar').click()
  await button(page, 'adet Sayısal').click()
  await choose(page, /^Sütun türü:/, 'Kategorik')
  const confirmDialog = page.getByRole('dialog', { name: 'Sütun türü değiştirilsin mi?' })
  await expect(confirmDialog).toContainText('Dağılım grafikleri')
  await confirmDialog.getByRole('button', { name: 'Vazgeç', exact: true }).click()
  await expect(confirmDialog).toBeHidden()
  await expect(button(page, 'adet Sayısal')).toBeVisible()
  await choose(page, /^Sütun türü:/, 'Kategorik')
  await confirmDialog.getByRole('button', { name: 'Türü değiştir', exact: true }).click()
  await expect(button(page, 'adet Kategorik')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('columnheader', {name: 'adet Kategorik'})).toBeVisible()
  await section(page, 'Notlar').click()
  await expect(page.getByText('Test notu')).toBeVisible()
  await section(page, 'Sütunlar').click()
  await button(page, 'adet Kategorik').click()
  await choose(page, /^Sütun türü:/, 'Sayısal (Otomatik)')
  await confirmDialog.getByRole('button', { name: 'Türü değiştir', exact: true }).click()
  await expect(button(page, 'adet Sayısal')).toBeVisible()
})

test('chart gestures, category percentages, narrow layout and accessible navigation', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'geçiş.csv')
  await choose(page, /^Dağılım sütunu:/, 'adet Sayısal')
  const card = page.locator('.distribution-panel')
  const chart = card.locator('.slide-window')
  const height = (await card.boundingBox())!.height
  await button(page, 'Kutu grafiği').click()
  await expect(button(page, 'Kutu grafiği')).toHaveAttribute('aria-current', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('slider')).toBeVisible()
  await choose(page, /^Dağılım sütunu:/, 'grup Kategorik')
  expect((await card.boundingBox())!.height).toBeCloseTo(height, 3)
  await expect(chart.locator('.category-chart i').first()).toHaveAttribute('style', /50%/)
  await chart.hover()
  await page.mouse.wheel(130, 0)
  await expect(button(page, 'Halka grafik')).toHaveAttribute('aria-current', 'true')
  await expect.poll(() => card.locator('.carousel').evaluate(el => (el as HTMLElement).style.getPropertyValue('--page'))).toBe('1')
  const box = (await chart.boundingBox())!
  await page.mouse.move(box.x + box.width * .75, box.y + 100)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .25, box.y + 100, { steps: 8 })
  await page.mouse.up()
  await expect(button(page, '%100 yığılmış çubuk')).toHaveAttribute('aria-current', 'true')
  await page.setViewportSize({ width: 375, height: 780 })
  await button(page, 'Halka grafik').click()
  await expect(chart.locator('.donut')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('sample orders cover all column kinds with stable totals and a full year', () => {
  expect(demo.rows).toHaveLength(1500)
  expect(demo.duplicateRows).toBe(12)
  expect(demo.columns.slice(0, 15).map(c => c.kind)).toEqual([
    'id', 'date', 'category', 'category', 'category', 'category', 'number', 'number',
    'number', 'number', 'number', 'number', 'text', 'category', 'empty',
  ])
  const cities = frequencies(demo, 2)
  const { rest } = groupCategories(cities)
  expect(cities).toHaveLength(19)
  expect(cities).toContainEqual({ label: 'Eskişehir', count: 60 })
  expect(rest).toHaveLength(12)
  expect(rest).toContainEqual({ label: 'Muğla', count: 59 })
  expect(rest.reduce((sum, item) => sum + item.count, 0)).toBe(147)
  expect(rest).toContainEqual(expect.objectContaining({ label: 'Rize', count: 9 }))
  expect(demo.columns[6].missing).toBeGreaterThan(0)
  expect(demo.rows.some(row => row[1] === '2025-12-31')).toBe(true)
  expect(demo.rows.every(row => Math.round(+row[7] * Math.round(+row[8] * 100) * (100 - +row[9]) / 100) === Math.round(+row[10] * 100))).toBe(true)
})

test('old example keeps its own column notes after adding the new example', async ({ page }) => {
  await page.goto('/')
  await expect(activeDataset(page, demo.name)).toBeEnabled()
  await page.evaluate(async () => {
    const id = 'demo-siparisler-v1'
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('veri-atlasi', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('workspaces', 'readwrite')
      tx.objectStore('workspaces').put({ id, isDemo: true, name: 'ornek_siparisler.csv', rowCount: 120,
        roles: ['excluded', 'excluded', 'excluded', 'excluded', 'excluded', 'target', 'excluded', 'excluded'],
        notes: { general: '', columns: { 5: 'Eski tutar notu' } } })
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    db.close()
    localStorage.setItem('veri-atlasi.active.v1', id)
  })
  await page.reload()
  await expect(activeDataset(page, 'ornek_siparisler.csv')).toBeEnabled()
  await section(page, 'Notlar').click()
  await expect(page.getByText('Eski tutar notu')).toBeVisible()
  await activeDataset(page, 'ornek_siparisler.csv').click()
  await button(page, demo.name + ' 1.500 satır · 19 sütun · Örnek veri').click()
  await section(page, 'Notlar').click()
  await expect(page.getByText('Eski tutar notu')).toHaveCount(0)
})

test('overview starts on the first column after navigation, reload and upload', async ({ page }) => {
  await page.goto('/')
  const picker = page.getByRole('button', { name: /^Dağılım sütunu:/ })
  await expect(picker).toHaveText('Sipariş No')
  await choose(page, /^Dağılım sütunu:/, 'Şehir Kategorik')
  await section(page, 'Veri bulguları').click()
  await section(page, 'Genel bakış').click()
  await expect(picker).toHaveText('Sipariş No')
  await choose(page, /^Dağılım sütunu:/, 'Toplam Tutar Sayısal')
  await page.reload()
  await expect(picker).toHaveText('Sipariş No')
  await upload(page, 'sıra.csv')
  await expect(picker).toHaveText('grup')
})

async function openHistogram(page: import('@playwright/test').Page) {
  await page.goto('/')
  await expect(activeDataset(page, demo.name)).toBeEnabled()
  await choose(page, /^Dağılım sütunu:/, 'Toplam Tutar Sayısal')
}

test('drag and wheel move the indicator with the track, preserve ordinary right click and settle by distance', async ({ page }) => {
  await openHistogram(page)
  const chart = page.locator('.slide-window')
  const controls = page.locator('.slide-controls')
  await expect(controls.getByRole('button')).toHaveCount(3)
  await chart.scrollIntoViewIfNeeded()
  const { x, y } = (await chart.boundingBox())!
  const width = (await chart.locator('.slide-track').boundingBox())!.width
  const progress = () => page.locator('.carousel').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--page')))
  const indicatorX = async () => (await controls.locator('.slide-indicator').boundingBox())!.x
  const initial = await indicatorX()
  await page.evaluate(() => {
    document.addEventListener('contextmenu', event => {
      document.body.dataset.blocked = String(event.defaultPrevented)
      event.preventDefault()
    })
  })
  await page.mouse.click(x + width * .8, y + 100, { button: 'right' })
  await expect(page.locator('body')).toHaveAttribute('data-blocked', 'false')
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(x + width * .5, y + 100, { steps: 5 })
  await expect.poll(progress).toBeCloseTo(.3, 1)
  expect(await indicatorX()).toBeGreaterThan(initial + 2)
  await page.waitForTimeout(120)
  await page.mouse.up({ button: 'right' })
  await expect(page.locator('body')).toHaveAttribute('data-blocked', 'true')
  await expect.poll(progress).toBe(1)
  await chart.hover()
  await chart.evaluate(el => {
    el.dispatchEvent(new WheelEvent('wheel', {deltaX: el.querySelector('.slide-track')!.clientWidth * .4, cancelable: true}))
    el.dispatchEvent(new WheelEvent('wheel', {deltaX: 1, cancelable: true}))
  })
  await expect.poll(progress).toBe(2)
  await button(page, 'Histogram').click()
  await expect.poll(progress).toBe(0)
})

test('slow wheel movement allows a pause and grabbing interrupts an active transition', async ({ page }) => {
  await openHistogram(page)
  const chart = page.locator('.slide-window')
  await chart.scrollIntoViewIfNeeded()
  const { x, y } = (await chart.boundingBox())!
  const width = (await chart.locator('.slide-track').boundingBox())!.width
  const progress = () => page.locator('.carousel').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--page')))
  await page.clock.install()
  const start = new Date(Date.now() + 2000)
  await page.clock.pauseAt(start)
  const wheel = (dx: number) => chart.evaluate((el, deltaX) => {
    el.dispatchEvent(new WheelEvent('wheel', { deltaX, cancelable: true }))
  }, dx)
  for (let i = 0; i < 50; i++) {
    await wheel(width * .006)
    await page.clock.runFor(16)
  }
  expect(await progress()).toBeCloseTo(.3)
  await page.clock.runFor(120)
  expect(await progress()).toBeGreaterThan(.4)
  await page.clock.runFor(800)
  expect(await progress()).toBe(1)
  await button(page, 'Histogram').click()
  await page.clock.runFor(550)
  await button(page, 'Kutu grafiği').click()
  await page.clock.runFor(200)
  await page.mouse.move(x + width * .75, y + 110)
  await page.mouse.down()
  const grabbed = await progress()
  expect(grabbed).toBeGreaterThan(.1)
  expect(grabbed).toBeLessThan(.5)
  await page.clock.runFor(1500)
  expect(await progress()).toBe(grabbed)
  await page.mouse.move(x + width * .45, y + 110)
  await page.clock.runFor(1500)
  expect(await progress()).toBeCloseTo(grabbed + .3, 1)
  await page.mouse.up()
  await page.clock.runFor(800)
  expect(await progress()).toBe(1)
})

test('small wheel deltas continue moving the track without an early snap or double advance', async ({ page }) => {
  await openHistogram(page)
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  const chart = page.locator('.slide-window')
  const progress = () => page.locator('.carousel').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--page')))
  await chart.evaluate(el => {
    const send = (deltaX: number) => el.dispatchEvent(new WheelEvent('wheel', { deltaX, cancelable: true }))
    send(el.querySelector('.slide-track')!.clientWidth * .64)
    let count = 0
    const id = window.setInterval(() => {
      send(1)
      if (++count === 10) clearInterval(id)
    }, 16)
  })
  await page.clock.runFor(125)
  expect(await progress()).toBeGreaterThan(.64)
  expect(await progress()).toBeLessThan(.67)
  await page.clock.runFor(160)
  expect(await progress()).toBeGreaterThan(.75)
  await page.clock.runFor(800)
  expect(await progress()).toBe(1)
})

test('slides keep a responsive gap, follow the pointer and align with the viewport', async ({ page }) => {
  await openHistogram(page)
  const chart = page.locator('.slide-window')
  const slides = chart.locator('.slide')
  await chart.scrollIntoViewIfNeeded()
  const box = (await chart.boundingBox())!
  await page.mouse.move(box.x + box.width * .8, box.y + 90)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .4, box.y + 90, { steps: 5 })
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
  const first = (await slides.first().boundingBox())!
  const second = (await slides.nth(1).boundingBox())!
  expect(Math.abs(first.x - box.x + box.width * .4)).toBeLessThan(2)
  expect(second.x - first.x - first.width).toBeGreaterThan(30)
  await page.mouse.up()
  await button(page, 'Kümülatif dağılım').click()
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 })
    await expect.poll(async () => {
      const window = (await chart.boundingBox())!
      const last = (await slides.last().boundingBox())!
      return Math.abs(last.x - window.x) + Math.abs(last.width - window.width)
    }).toBeLessThan(1)
  }
})

test('five percent of visible width is inclusive, uses net distance and limits each gesture to one page', async ({ page }) => {
  await openHistogram(page)
  const chart = page.locator('.slide-window')
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  const swipe = async (fractions: number[], end: number) => {
    await chart.evaluate((node, steps) => {
      const width = node.getBoundingClientRect().width
      for (const fraction of steps) node.dispatchEvent(new WheelEvent('wheel', { deltaX: width * fraction, cancelable: true }))
    }, fractions)
    await page.clock.runFor(950)
    await expect(page.locator('.slide-controls button').nth(end)).toHaveAttribute('aria-current', 'true')
  }
  await swipe([.05], 0)
  await swipe([.32, -.29], 0)
  await swipe([.051], 1)
  await swipe([-.05], 1)
  await swipe([-.051], 0)
  await swipe([1.4, 1.2], 1)
})

test('drag batches input and disables chart hit testing until release completes', async ({ page }) => {
  await openHistogram(page)
  const chart = page.locator('.slide-window')
  const track = chart.locator('.slide-track')
  await chart.scrollIntoViewIfNeeded()
  const {x, y, width} = (await chart.boundingBox())!
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  await page.mouse.move(x + width * .7, y + 110)
  await page.mouse.down()
  await page.mouse.move(x + width * .6, y + 110, { steps: 8 })
  const progress = () => page.locator('.carousel').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--page')))
  expect(await progress()).toBe(0)
  await page.clock.runFor(20)
  expect(await progress()).toBeGreaterThan(.08)
  await expect(track).toHaveCSS('pointer-events', 'none')
  await page.mouse.move(x + width * .68, y + 110)
  await page.mouse.up()
  await page.clock.runFor(600)
  expect(await progress()).toBe(0)
  await expect(track).toHaveCSS('pointer-events', 'auto')
})

test('touchpad pauses around the five percent threshold allow continuation and reversal', async ({ page }) => {
  await openHistogram(page)
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  const chart = page.locator('.slide-window')
  const width = (await chart.boundingBox())!.width
  const stride = (await chart.locator('.slide-track').boundingBox())!.width
  const progress = () => page.locator('.carousel').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--page')))
  const move = async (fraction: number) => {
    await chart.evaluate((node, dx) => node.dispatchEvent(new WheelEvent('wheel', {deltaX: dx, cancelable: true})), fraction * width)
    await page.clock.runFor(300)
  }
  await move(.04)
  expect(await progress()).toBeCloseTo(.04 * width / stride, 3)
  await move(.04)
  expect(await progress()).toBeCloseTo(.08 * width / stride, 3)
  await move(-.05)
  await page.clock.runFor(650)
  expect(await progress()).toBe(0)
  await move(.04)
  await move(.04)
  await page.clock.runFor(650)
  expect(await progress()).toBe(1)
})

test('bar highlight covers the plot and the tooltip follows the pointer without clipping', async ({ page }) => {
  await openHistogram(page)
  const plot = page.locator('.slide').first().locator('.distribution-plot')
  await plot.scrollIntoViewIfNeeded()
  const box = (await plot.boundingBox())!
  const tip = plot.locator('.distribution-tooltip')
  await page.mouse.move(box.x + 10, box.y + 20)
  await expect(tip).toHaveCSS('opacity', '1')
  const first = (await tip.boundingBox())!
  expect(first.x).toBeGreaterThan(box.x + 10)
  const height = await plot.locator('.bar-cell').first().evaluate(el => parseFloat(getComputedStyle(el, '::before').height))
  expect(height).toBeGreaterThan(box.height)
  const cell = (await plot.locator('.bar-cell').first().boundingBox())!
  const highlightWidth = await plot.locator('.bar-cell').first().evaluate(el => parseFloat(getComputedStyle(el, '::before').width))
  expect(Math.abs(highlightWidth - cell.width)).toBeLessThan(1)
  await page.mouse.move(cell.x + cell.width - 2, box.y + 100)
  await expect(plot.locator('.bar-cell').first()).toHaveAttribute('data-active', 'true')
  await page.mouse.move(cell.x + cell.width + 2, box.y + 100)
  await expect(plot.locator('.bar-cell').nth(1)).toHaveAttribute('data-active', 'true')
  await page.mouse.move(box.x + 10, box.y + 130)
  await expect.poll(async () => (await tip.boundingBox())!.y).toBeGreaterThan(first.y + 60)
  await page.mouse.move(box.x + box.width - 10, box.y + 130)
  await expect(plot.locator('.bar-cell').last()).toHaveAttribute('data-active', 'true')
  const last = (await tip.boundingBox())!
  expect(last.x).toBeGreaterThanOrEqual(box.x)
  expect(last.x + last.width).toBeLessThan(box.x + box.width - 10)
  await page.mouse.move(0, 0)
  await expect(tip).toHaveCSS('opacity', '0')
})

test('keyboard focus stays on dots and clicking a bar cannot pin its tooltip', async ({ page }) => {
  await openHistogram(page)
  const chart = page.locator('.carousel')
  const cell = chart.locator('.bar-cell').first()
  await cell.click()
  await page.mouse.move(0, 0)
  await expect(chart.locator('.distribution-tooltip').first()).toHaveCSS('opacity', '0')
  await expect(cell).toHaveAttribute('data-active', 'false')
  await button(page, 'Histogram').press('ArrowRight')
  await expect(button(page, 'Kutu grafiği')).toBeFocused()
  await expect(chart).not.toBeFocused()
})

test('fast wheel bursts stay aligned at the edges and stop after one slide', async ({ page }) => {
  await openHistogram(page)
  const chart = page.locator('.slide-window')
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  for (const [direction, expected] of [[-1, 0], [1, 1], [1, 2], [1, 2], [-1, 1]]) {
    await chart.evaluate((node, sign) => {
      for (const dx of [4000, 2200, 300, 40, 6]) {
        node.dispatchEvent(new WheelEvent('wheel', { deltaX: sign * dx, cancelable: true }))
      }
    }, direction)
    await page.clock.runFor(450)
    const box = (await chart.boundingBox())!
    const active = (await chart.locator('.slide').nth(expected).boundingBox())!
    expect(Math.abs(active.x - box.x)).toBeLessThan(1)
    await expect(chart).not.toHaveAttribute('data-moving', 'true')
  }
})

test('returning from box plot to histogram resists late reverse noise and settles promptly', async ({ page }) => {
  await openHistogram(page)
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  await button(page, 'Kutu grafiği').click()
  await page.clock.runFor(550)
  const chart = page.locator('.slide-window')
  const wheel = (fraction: number) => chart.evaluate((el, f) =>
    el.dispatchEvent(new WheelEvent('wheel', { deltaX: el.clientWidth * f, cancelable: true })), fraction)
  const progress = () => page.locator('.carousel').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--page')))
  await wheel(-.16)
  await page.clock.runFor(65)
  await wheel(.01)
  await page.clock.runFor(65)
  expect(await progress()).toBeLessThan(.7)
  await wheel(.005)
  await page.clock.runFor(450)
  expect(await progress()).toBe(0)
  await expect(button(page, 'Histogram')).toHaveAttribute('aria-current', 'true')
})

test('rare categories stay within ten percent and use a single scrolling legend', async ({ page }) => {
  const labels = Array.from({ length: 12 }, (_, i) => 'Alt ' + i)
  const entries = [...Array(172).fill('Ana'), ...Array(8).fill('Tam yüzde dört'), ...labels,
    ...Array.from({length: 8}, (_, i) => 'Ek ' + i)]
  const shares = groupCategories([{label:'A', count: 172}, {label:'B', count:8},
    ...Array.from({length: 20}, (_, i) => ({label:String(i), count:1}))])
  expect(shares.groups.map(item => item.count)).toEqual([172, 8, 20])
  expect(groupCategories(Array.from({length: 200}, (_, i) => ({label:String(i), count:1}))).rest).toHaveLength(20)
  await page.goto('/')
  await upload(page, 'oran.csv', 'grup;boş\n' + entries.map(label => label + ';').join('\n'))
  await button(page, 'Halka grafik').click()
  const legend = page.locator('.ring .share-legend')
  const toggle = legend.getByRole('button', { name: /Diğer/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(() => toggle.evaluate(button =>
    Math.round(button.getBoundingClientRect().top - button.parentElement!.getBoundingClientRect().top)
  )).toBe(8)
  await expect(legend.locator('ul')).toHaveCSS('overflow-y', 'visible')
  expect(await legend.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  await legend.getByRole('searchbox').fill('Alt 11')
  await expect(legend.locator('li')).toHaveCount(1)
  await expect(legend.locator('li')).toContainText('Alt 11')
  await legend.getByRole('button', { name: 'Aramayı temizle' }).click()
  await expect(legend.getByRole('searchbox')).toBeFocused()
  await expect(legend.getByRole('searchbox')).toHaveValue('')
  await expect(legend.locator('li')).toHaveCount(20)
  await toggle.press('Space')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(legend.getByRole('searchbox')).toBeHidden()
})
