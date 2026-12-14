import { formatNumber, formatPercent } from './format'
import { missingMarkers, outlierBounds, parseNumericValue, summarize } from './profile'
import type { Dataset, NumericSummary } from './types'

export const checks = [
  ['missing', 'Eksik değerler', 'Eksikliğin anlamını araştır. Doldurma gerekiyorsa sayısal alanlarda medyanı değerlendir. İsteğe bağlı alanlar boş kalabilir.'],
  ['repeat', 'Tekrarlanan satırlar', 'Aynı işlem birden fazla kez kaydedilmişse tek kaydı tutabilirsin.'],
  ['constant', 'Boş ve sabit sütunlar', 'Boş sütunlarda veri aktarımını kontrol et. Sabit sütunu analizde işlevi yoksa çıkarmayı değerlendir. Eksiklik ayrıca anlamlı olabilir.'],
  ['outlier', 'Aykırı değer adayları', 'Değerin kaynağını ve ölçü birimini kontrol et. Geçerli uç gözlemleri koru.'],
  ['equal', 'Aynı içerikli sütunlar', 'Sütunların aynı bilgiyi temsil ettiğini doğrula. Ardından daha güvenilir olanı kullanmayı değerlendir.'],
] as const

export type Check = typeof checks[number][0]
export interface Finding {
  title: string
  columns: number[]
  rows: number[]
  detail: string
  variants?: { value: string; count: number }[]
}

interface PresentCell {
  rowIndex: number
  raw: string
  value: string
}

export function isOutlierColumn(data: Dataset, index: number): boolean {
  const column = data.columns[index]
  if (!column) return false
  const view = numericView(data, index)
  const summary = column.numeric ?? view?.summary ?? null
  const numericCount = view?.sorted.length ?? 0
  return Boolean(summary && outlierBounds(summary, numericCount))
}

function presentValues(data: Dataset, columnIndex: number): PresentCell[] {
  const cells: PresentCell[] = []
  data.rows.forEach((row, rowIndex) => {
    const raw = row[columnIndex]
    const value = raw.trim()
    if (value) cells.push({ rowIndex, raw, value })
  })
  return cells
}

// Sütunun dolu değerlerinin en az %90'ı sayıysa ve en az 4 sayı varsa
// sayısal bir görünüm döndürür. Sayı olmayan değerler ayrıca listelenir.
export function numericView(data: Dataset, index: number):
  { sorted: number[]; summary: NumericSummary; nonNumericRows: number[] } | null {
  const column = data.columns[index]
  if (!column || column.kind === 'id' || column.kind === 'date' || !column.present) return null
  const decimalComma = data.delimiter !== ','
  const cells = presentValues(data, index)
  const numbers: number[] = []
  const nonNumericRows: number[] = []
  for (const cell of cells) {
    const parsed = parseNumericValue(cell.value, decimalComma)
    if (parsed === null) nonNumericRows.push(cell.rowIndex)
    else numbers.push(parsed)
  }
  if (column.numeric) {
    return { sorted: numbers.sort((a, b) => a - b), summary: column.numeric, nonNumericRows: [] }
  }
  if (numbers.length < 4 || numbers.length / cells.length < 0.9) return null
  const sorted = numbers.sort((a, b) => a - b)
  return { sorted, summary: summarize(sorted), nonNumericRows }
}

export function inspectDataset(data: Dataset, check: Check): Finding[] {
  switch (check) {
    case 'missing': return findMissing(data)
    case 'repeat': return findRepeatedRows(data)
    case 'constant': return findConstantColumns(data)
    case 'outlier': return findOutliers(data)
    case 'equal': return findEqualColumns(data)
  }
}

function findMissing(data: Dataset): Finding[] {
  return data.columns.flatMap((column, columnIndex) => {
    if (!column.present) return []
    const blankRows: number[] = []
    data.rows.forEach((row, rowIndex) => {
      if (!row[columnIndex].trim()) blankRows.push(rowIndex)
    })
    const markerRows: number[] = []
    const markerCounts = new Map<string, number>()
    for (const cell of presentValues(data, columnIndex)) {
      if (missingMarkers.has(cell.value.toLowerCase())) {
        markerRows.push(cell.rowIndex)
        markerCounts.set(cell.value, (markerCounts.get(cell.value) ?? 0) + 1)
      }
    }
    if (!blankRows.length && !markerRows.length) return []
    const sortedMarkers = [...markerCounts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
    const markerCount = sortedMarkers.reduce((sum, entry) => sum + entry.count, 0)
    const rows = blankRows.length ? blankRows : markerRows
    const detail = blankRows.length
      ? formatNumber(blankRows.length) + ' eksik · ' + formatPercent(blankRows.length, data.rows.length) +
        (markerCount ? ' · ayrıca ' + formatNumber(markerCount) + ' olası işaret (' + sortedMarkers.map(entry => entry.value).join(', ') + ')' : '')
      : formatNumber(markerCount) + ' olası eksik işareti (' + sortedMarkers.map(entry => entry.value).join(', ') + ') · ' +
        formatPercent(markerCount, data.rows.length)
    const finding: Finding = { title: column.name, columns: [columnIndex], rows, detail }
    if (sortedMarkers.length) finding.variants = sortedMarkers
    return [finding]
  })
}

function findRepeatedRows(data: Dataset): Finding[] {
  const groups = new Map<string, number[]>()
  data.rows.forEach((row, rowIndex) => {
    const key = JSON.stringify(row)
    const rows = groups.get(key)
    if (rows) rows.push(rowIndex)
    else groups.set(key, [rowIndex])
  })
  return [...groups.values()]
    .filter(rows => rows.length > 1)
    .map(rows => ({
      title: 'Kayıt ' + (rows[0] + 1),
      columns: [],
      rows,
      detail: formatNumber(rows.length - 1) + ' fazladan tekrar',
    }))
}

function findConstantColumns(data: Dataset): Finding[] {
  return data.columns.flatMap((column, columnIndex) => {
    if (column.present && column.unique !== 1) return []
    const detail = column.present
      ? 'Sabit değer · ' + presentValues(data, columnIndex)[0].raw + ' · ' + formatNumber(column.present) + ' dolu kayıt'
      : 'Tamamen boş'
    return [{ title: column.name, columns: [columnIndex], rows: [], detail }]
  })
}

function findOutliers(data: Dataset): Finding[] {
  const decimalComma = data.delimiter !== ','
  return data.columns.flatMap((column, columnIndex) => {
    const view = numericView(data, columnIndex)
    const summary = column.numeric ?? view?.summary ?? null
    const numericCount = view?.sorted.length ?? 0
    const bounds = summary ? outlierBounds(summary, numericCount) : null
    if (!summary || !bounds) return []
    const rows: number[] = []
    for (const cell of presentValues(data, columnIndex)) {
      const parsed = parseNumericValue(cell.value, decimalComma)
      if (parsed !== null && (parsed < bounds.lowerFence || parsed > bounds.upperFence)) {
        rows.push(cell.rowIndex)
      }
    }
    if (!rows.length) return []
    const hideLower = summary.min >= 0 && bounds.lowerFence < 0
    const detail = hideLower
      ? formatNumber(rows.length) + ' aday · üst sınır ' + formatNumber(bounds.upperFence) + ' (tüm değerler 0 veya üstünde olduğu için alt sınır uygulanmadı)'
      : formatNumber(rows.length) + ' aday · IQR sınırları ' + formatNumber(bounds.lowerFence) + ' – ' + formatNumber(bounds.upperFence)
    return [{ title: column.name, columns: [columnIndex], rows, detail }]
  })
}

function findEqualColumns(data: Dataset): Finding[] {
  const candidates = new Map<string, number[]>()
  data.columns.forEach((column, columnIndex) => {
    if (!column.present) return
    const key = JSON.stringify(data.rows.map(row => row[columnIndex]))
    const columns = candidates.get(key)
    if (columns) columns.push(columnIndex)
    else candidates.set(key, [columnIndex])
  })
  return [...candidates.values()]
    .filter(columns => columns.length > 1)
    .map(columns => ({
      title: columns.map(columnIndex => data.columns[columnIndex].name).join(' · '),
      columns,
      rows: [],
      detail: formatNumber(data.rows.length) + ' kayıtta bire bir aynı içerik',
    }))
}
