import { demo } from '../src/data/demo'
import { expect, test } from '@playwright/test'
import { parseCsv } from '../src/data/csv'
import { advice } from '../src/data/findingAdvice'
import { type Check, inspectDataset, numericView } from '../src/data/findings'
import { button, choose, section, upload } from './support'

const csv = 'kod;sehir;bas;son;bos;es;isaret\nA;Ankara;2025-01-03;2025-01-01;;Ankara;-\nA;ANKARA;2025-01-03;2025-01-05;;ANKARA;\nA;Ankara;2025-01-03;2025-01-01;;Ankara;-'
test('local findings preserve evidence', () => {
  const dataset = parseCsv(csv, 'findings', 'findings.csv')
  expect(inspectDataset(dataset, 'missing').map(item => [item.title, item.rows])).toEqual([['isaret', [1]]])
  expect(inspectDataset(dataset, 'repeat')[0].rows).toEqual([0, 2])
  expect(inspectDataset(dataset, 'equal')[0].columns).toEqual([1, 5])
  expect(inspectDataset(dataset, 'constant').map(item => item.title)).toContain('bos')
})

test('findings show source records, a conditional suggestion and a column shortcut', async ({page}) => {
  await page.goto('/')
  await upload(page, 'findings.csv', csv)
  await section(page, 'Veri bulguları').click()
  await button(page, 'Eksik değerler').click()
  await expect(page.getByText(/Eksikliğin anlamını araştır/)).toBeVisible()
  await expect(page.locator('.finding-menu button')).toHaveCount(5)
  await expect(page.locator('.finding-records').getByRole('rowheader', {name:'2'})).toBeVisible()
  await button(page, 'Not al').click()
  const editor = page.getByRole('dialog')
  await expect(editor).toContainText('Veri seti geneli')
  await expect(editor.locator('[placeholder]')).toHaveCount(0)
  await expect(editor.locator('textarea')).toHaveCSS('resize', 'none')
  await editor.locator('textarea').fill('Genel bulgu')
  await editor.locator('textarea').press('Control+Enter')
  await expect(editor).toBeHidden()
  await button(page, 'Sütuna git · isaret').click()
  await expect(page.locator('#column-detail-title')).toHaveText('isaret')
})

test('the existing example demonstrates all five automatic checks', () => {
  for (const check of ['missing', 'repeat', 'constant', 'outlier', 'equal'] as const) {
    expect(inspectDataset(demo, check).length, check).toBeGreaterThan(0)
  }
})

test('demo inspection summary matches expected counts, row totals and titles', () => {
  const summarize = (check: Check) => {
    const items = inspectDataset(demo, check)
    return {
      count: items.length,
      rowCounts: items.map(item => item.rows.length),
      totalRows: items.reduce((sum, item) => sum + item.rows.length, 0),
      titles: items.map(item => item.title),
    }
  }

  expect(summarize('missing')).toEqual({
    count: 3,
    rowCounts: [52, 41, 250],
    totalRows: 343,
    titles: ['Müşteri Yaşı', 'Teslimat Süresi', 'Müşteri Yorumu'],
  })

  const repeat = summarize('repeat')
  expect(repeat.count).toBe(12)
  expect(repeat.rowCounts).toEqual(Array(12).fill(2))
  expect(repeat.totalRows).toBe(24)
  expect(repeat.titles.every(title => /^Kayıt \d+$/.test(title))).toBe(true)

  expect(summarize('constant')).toEqual({
    count: 2,
    rowCounts: [0, 0],
    totalRows: 0,
    titles: ['Kupon Kodu', 'Satış Kanalı'],
  })

  expect(summarize('outlier')).toEqual({
    count: 3,
    rowCounts: [132, 115, 66],
    totalRows: 313,
    titles: ['Birim Fiyat', 'Toplam Tutar', 'Teslimat Süresi'],
  })

  expect(summarize('equal')).toEqual({
    count: 1,
    rowCounts: [0],
    totalRows: 0,
    titles: ['Şehir · Fatura Şehri'],
  })
})

const evidenceCsv = [
  'id;yas;sehir;tarih;skor;durum',
  '1;25;Ankara;2025-01-01;3;aktif',
  '2;;ankara;01.02.2025;1;Aktif',
  '3;31;Ankara ;2025-13-01;0;pasif',
  '4;bilinmiyor;İstanbul;2025-02-28;2;aktif',
  '5;40;istanbul;2025-03-01;-;aktif',
  '6;999;Izmir;2025-03-02;5;aktif',
  '7;28;İzmir;2025-03-03;6;aktif',
  '8;27;İzmir;2025-03-04;7;aktif',
  '9;33;İzmir;2025-03-05;4;aktif',
  '10;29;İzmir;2025-03-06;5;aktif',
  '11;30;İzmir;2025-03-07;6;aktif',
].join('\n')

test('mostly-numeric columns support outlier and missing checks without mutating column kinds', () => {
  const dataset = parseCsv(evidenceCsv, 'evidence', 'evidence.csv')

  const yasView = numericView(dataset, 1)
  expect(yasView?.nonNumericRows).toEqual([3])

  const outliers = inspectDataset(dataset, 'outlier')
  const yasOutlier = outliers.find(item => item.title === 'yas')
  expect(yasOutlier?.rows).toEqual([5])

  const yasMissing = inspectDataset(dataset, 'missing').find(item => item.title === 'yas')!
  const [, yasAdvice] = advice(dataset, 'missing', yasMissing, '')
  expect(yasAdvice).toContain('medyanı')

  const demoMissing = inspectDataset(demo, 'missing')
  const commentMissing = demoMissing.find(item => item.title === 'Müşteri Yorumu')
  expect(commentMissing?.detail).toContain('N/A')
  expect(commentMissing?.rows).toHaveLength(250)

  const demoOutliers = inspectDataset(demo, 'outlier')
  expect(demoOutliers.every(item => item.detail.includes('alt sınır uygulanmadı'))).toBe(true)

  // Demo sütun türleri değişmemeli.
  expect(demo.columns[15].kind).toBe('category')
  expect(demo.columns[6].kind).toBe('number')
})

test('advice uses real column numbers, concrete examples and conditional Turkish', () => {
  const missing = inspectDataset(demo, 'missing')
  const ageMissing = missing.find(item => item.title === 'Müşteri Yaşı')!
  const [, ageAdvice] = advice(demo, 'missing', ageMissing, '')
  expect(ageAdvice).toContain('Eksikliğin anlamını araştır.')
  expect(ageAdvice).toContain('medyanı (45)')
  expect(ageAdvice).toContain('Ortalama')
  expect(ageAdvice).toContain('analiz dışında bırakmak da bir seçenek')

  const commentMissing = missing.find(item => item.title === 'Müşteri Yorumu')!
  const [, commentAdvice] = advice(demo, 'missing', commentMissing, '')
  expect(commentAdvice).toContain('isteğe bağlıysa')
  expect(commentAdvice).toContain('N/A')

  const repeatItem = inspectDataset(demo, 'repeat')[0]
  const [repeatFact, repeatAdvice] = advice(demo, 'repeat', repeatItem, '')
  expect(repeatFact).toContain('2 kopya · Kayıtlar')
  expect(repeatAdvice).toContain('1.488 satır kalır')

  const equalItem = inspectDataset(demo, 'equal')[0]
  const [, equalAdvice] = advice(demo, 'equal', equalItem, '')
  expect(equalAdvice).toContain("'Fatura Şehri'")
  expect(equalAdvice).toContain("'Şehir'")

  const unitPriceOutlier = inspectDataset(demo, 'outlier').find(item => item.title === 'Birim Fiyat')!
  const unitPriceCol = demo.columns[unitPriceOutlier.columns[0]]
  const [, outlierAdvice] = advice(demo, 'outlier', unitPriceOutlier, '')
  const rightSkewed = unitPriceOutlier.rows.length / unitPriceCol.present > 0.05 && (unitPriceCol.numeric?.skewness ?? 0) >= 1
  if (rightSkewed) {
    expect(outlierAdvice).toContain('sağa çarpık')
  } else {
    expect(outlierAdvice).toContain('ölçü birimini kontrol et')
  }
  expect(outlierAdvice).toContain('%8,8 oranı dolu kayıtlar üzerinden hesaplandı.')

  const evidenceDataset = parseCsv(evidenceCsv, 'evidence', 'evidence.csv')
  const yasOutlier = inspectDataset(evidenceDataset, 'outlier').find(item => item.title === 'yas')!
  const [, skewedOutlierAdvice] = advice(evidenceDataset, 'outlier', yasOutlier, '')
  expect(skewedOutlierAdvice).toContain('sağa çarpık')
  expect(skewedOutlierAdvice).toContain('%11,11 oranı dolu kayıtlar üzerinden hesaplandı.')

  const smallOutlierCsv = ['yas', ...Array.from({ length: 20 }, (_, i) => String(25 + (i % 10))), '999'].join('\n')
  const smallOutlierDataset = parseCsv(smallOutlierCsv, 'small-outlier', 'small-outlier.csv')
  const smallOutlierItem = inspectDataset(smallOutlierDataset, 'outlier')[0]
  const [, smallOutlierAdvice] = advice(smallOutlierDataset, 'outlier', smallOutlierItem, '')
  expect(smallOutlierAdvice).toContain('Az sayıda aday var: 999.')

  const edgeCsv = [
    'kat;bosluk;yuksek;ondalik',
    'A;Ankara;;1,5',
    'A;Ankara ;;2,5',
    'A;Ankara;;3.5',
    'B;Ankara;dolu;4,5',
    ';Ankara;dolu;5,5',
  ].join('\n')
  const edgeDataset = parseCsv(edgeCsv, 'edge', 'edge.csv')

  const katMissing = inspectDataset(edgeDataset, 'missing').find(item => item.title === 'kat')!
  const [, katAdvice] = advice(edgeDataset, 'missing', katMissing, '')
  expect(edgeDataset.columns[0].kind).toBe('category')
  expect(katAdvice).toContain("En sık değer 'A' (%75)")
  expect(katAdvice).toContain("'Bilinmiyor'")

  const highMissing = inspectDataset(edgeDataset, 'missing').find(item => item.title === 'yuksek')!
  const [, highAdvice] = advice(edgeDataset, 'missing', highMissing, '')
  expect(highAdvice).toContain('Kayıtların %60 kadarı boş.')
})

test('mobile findings use the compact selector, shared table and scoped notes', async ({page}) => {
  await page.setViewportSize({width: 390, height: 850})
  await page.goto('/')
  await section(page,'Veri bulguları').click()
  await choose(page,/^İncelenen kontrol:/,'Aykırı değer adayları')
  await expect(page.getByRole('button',{name:'Üst sınırın üstü'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Alt sınırın altı'})).toHaveCount(0)
  await choose(page,/^İncelenen kontrol:/,'Tekrarlanan satırlar')
  await expect(page.locator('.preview-frame tbody tr')).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await choose(page,/^İncelenen kontrol:/,'Eksik değerler')
  await page.locator('.finding-bar').filter({hasText:'Müşteri Yaşı'}).click()
  await expect(page.locator('.review-advice')).toContainText('medyanı')
  await button(page,'Sütuna not al').click()
  await expect(page.getByRole('dialog')).toContainText('Müşteri Yaşı')
})

test('summary strip selects checks, jumps to affected columns and does not overflow on mobile viewports', async ({ page }) => {
  await page.goto('/')
  await section(page, 'Veri bulguları').click()

  const summary = page.getByRole('region', { name: 'Bulgular özeti' })
  await expect(summary).toContainText('5 kontrolün 5 tanesinde bulgu var')

  await summary.getByRole('button', { name: /^Aynı içerikli sütunlar/ }).click()
  await expect(page.getByRole('heading', { name: 'Eşleşen sütunlar' })).toBeVisible()

  await choose(page, /^Durum:/, 'Bulgu bulunmayanlar')
  await expect(page.getByRole('heading', { name: 'Bulgu bulunmayan kontrol yok' })).toBeVisible()

  await summary.getByRole('button', { name: /^Eksik değerler/ }).click()
  await expect(page.getByRole('heading', { name: 'Eksiklik dağılımı' })).toBeVisible()

  for (const width of [640, 390, 320]) {
    await page.setViewportSize({ width, height: 850 })
    const metrics = await page.evaluate(() => {
      const strip = document.querySelector('.findings-summary')!
      const stripRect = strip.getBoundingClientRect()
      const chipRects = [...strip.querySelectorAll('button')].map(el => el.getBoundingClientRect())
      const rows = new Set(chipRects.map(rect => Math.round(rect.top))).size
      const allInside = chipRects.every(rect => rect.right <= stripRect.right + 0.5 && rect.left >= stripRect.left - 0.5)
      return {
        docScrollWidth: document.documentElement.scrollWidth,
        stripOverflows: strip.scrollWidth > strip.clientWidth + 1,
        stripRight: stripRect.right,
        rows,
        allInside,
      }
    })
    expect(metrics.docScrollWidth).toBe(width)
    expect(metrics.stripOverflows).toBe(false)
    expect(metrics.stripRight).toBeLessThanOrEqual(width)
    expect(metrics.allInside).toBe(true)
    if (width <= 390) expect(metrics.rows).toBeGreaterThan(2)
  }

  await page.setViewportSize({ width: 1280, height: 800 })
  await summary.getByRole('button', { name: /^Teslimat Süresi · / }).click()
  await expect(page.locator('#column-detail-title')).toHaveText('Teslimat Süresi')
})

test('mostly-numeric columns count toward eligible checks in UI metrics', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'evidence.csv', evidenceCsv)
  await section(page, 'Veri bulguları').click()

  const summary = page.getByRole('region', { name: 'Bulgular özeti' })
  await expect(summary).toContainText('5 kontrolün 2 tanesinde bulgu var')

  await summary.getByRole('button', { name: /^Aykırı değer adayları/ }).click()
  const stats = page.getByRole('region', { name: 'Kalite özeti' })
  await expect(stats.locator('.metric', { hasText: 'Etkilenen sütun' }).locator('dd')).toHaveText('1')
  await expect(stats.locator('.metric', { hasText: 'İncelenen sütun' }).locator('dd')).toHaveText('2')
})

test('finding tables share preview colors and keep the header in view while scrolling', async ({ page }) => {
  await page.goto('/')
  const colors = () => page.locator('.finding-grid, .preview-frame table').first().evaluate(table =>
    ['thead th', 'tbody tr:nth-child(2)'].map(selector => getComputedStyle(table.querySelector(selector)!).backgroundColor))
  await expect(page.locator('.preview-frame tbody tr').first()).toBeVisible()
  const palette = await colors()
  await section(page, 'Veri bulguları').click()
  await button(page, 'Tekrarlanan satırlar').click()
  const grid = page.locator('.finding-grid')
  await expect(grid).toBeVisible()
  expect(await colors()).toEqual(palette)
  const offset = await grid.evaluate(table => {
    const viewport = table.parentElement!
    viewport.scrollTop = viewport.scrollHeight
    return [viewport.scrollTop, table.querySelector('th')!.getBoundingClientRect().top - viewport.getBoundingClientRect().top]
  })
  expect(offset[0]).toBeGreaterThan(0)
  expect(Math.abs(offset[1])).toBeLessThan(2)
  const last = grid.locator('tbody tr').last()
  const firstRecord = (await last.locator('td').nth(1).innerText()).split(',')[0]
  await last.getByRole('button').click()
  await expect(page.locator('.finding-records tbody th').first()).toHaveText(firstRecord)
  await button(page, 'Boş ve sabit sütunlar').click()
  await expect(grid.getByRole('columnheader', {name: 'Doluluk'})).toBeVisible()
  expect(await colors()).toEqual(palette)
})

test('columns with only missing markers report missing findings and keep numeric columns unlocked', async ({ page }) => {
  const markerCsv = [
    'puan;not_alani;yas',
    '80;N/A;20',
    '90;-;22',
    'N/A;NULL;24',
    '70;iyi;26',
    '100;?;28',
    '80;ok;21',
    '90;ok;23',
    '70;ok;25',
    '100;ok;999',
    '85;ok;bilinmiyor',
  ].join('\n')
  const parsed = parseCsv(markerCsv, 'markers', 'markers.csv')
  expect(parsed.columns[0].kind).toBe('number')
  expect(parsed.columns[0].numeric?.mean).toBeCloseTo(85)
  expect(parsed.columns[0].numeric?.median).toBe(85)

  const missingFindings = inspectDataset(parsed, 'missing')
  expect(missingFindings.map(item => [item.title, item.rows])).toEqual([
    ['puan', [2]],
    ['not_alani', [0, 1, 2, 4]],
  ])

  await page.goto('/')
  await upload(page, 'markers.csv', markerCsv)
  await section(page, 'Sütunlar').click()
  await button(page, 'puan Sayısal').click()
  await expect(page.locator('.inspector-summary div').filter({ hasText: 'Ortalama' }).locator('dd')).toHaveText('85')

  await button(page, 'yas Metin').click()
  await choose(page, /^Sütun türü:/, 'Sayısal')
  await page.getByRole('dialog', { name: 'Sütun türü değiştirilsin mi?' }).getByRole('button', { name: 'Türü değiştir', exact: true }).click()
  await expect(button(page, 'yas Sayısal')).toBeVisible()
})
