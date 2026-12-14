import { checks, numericView, type Check, type Finding } from './findings'
import { formatNumber, formatPercent } from './format'
import { outlierBounds, parseNumericValue } from './profile'
import type { ColumnProfile, Dataset, NumericSummary } from './types'

const repeatSummaryCache = new WeakMap<Dataset, { groups: number; extra: number }>()

function repeatSummary(dataset: Dataset): { groups: number; extra: number } {
  const cached = repeatSummaryCache.get(dataset)
  if (cached) return cached
  const counts = new Map<string, number>()
  for (const row of dataset.rows) {
    const key = JSON.stringify(row)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  let groups = 0
  let extra = 0
  for (const count of counts.values()) {
    if (count > 1) {
      groups++
      extra += count - 1
    }
  }
  const summary = { groups, extra }
  repeatSummaryCache.set(dataset, summary)
  return summary
}

function hasOutliers(
  column: ColumnProfile,
  numeric: NumericSummary,
  view: ReturnType<typeof numericView>,
): boolean {
  if (column.outlierCount) return true
  if (!view) return false
  const bounds = outlierBounds(numeric, view.sorted.length)
  if (!bounds) return false
  return view.sorted[0] < bounds.lowerFence || view.sorted[view.sorted.length - 1] > bounds.upperFence
}

function modeValue(dataset: Dataset, columnIndex: number): { value: string; count: number } | null {
  const counts = new Map<string, number>()
  for (const row of dataset.rows) {
    const value = row[columnIndex].trim()
    if (!value) continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  let best: { value: string; count: number } | null = null
  for (const [value, count] of counts) {
    if (!best || count > best.count) best = { value, count }
  }
  return best
}

function formatVariantList(variants: { value: string; count: number }[], limit = 4): string {
  const shown = variants
    .slice(0, limit)
    .map(({ value, count }) => `'${value}' (${formatNumber(count)})`)
    .join(', ')
  const extra = variants.length > limit ? ` ve ${formatNumber(variants.length - limit)} değer daha` : ''
  return shown + extra
}

function missingAdvice(dataset: Dataset, item: Finding): [string, string] {
  const columnIndex = item.columns[0]
  const column = dataset.columns[columnIndex]
  const totalRows = dataset.rows.length
  const markerCount = item.variants?.reduce((sum, entry) => sum + entry.count, 0) ?? 0
  const effectiveMissing = column.missing || markerCount
  const missingRatio = totalRows ? effectiveMissing / totalRows : 0
  const fact = column.missing
    ? `${formatNumber(column.missing)} kayıt eksik (${formatPercent(column.missing, totalRows)}).`
    : `${formatNumber(markerCount)} olası eksik işareti (${formatPercent(markerCount, totalRows)}).`

  const parts = ['Eksikliğin anlamını araştır.']
  const highMissing = missingRatio >= 0.5
  const view = column.numeric ? null : numericView(dataset, columnIndex)
  const numeric = column.numeric ?? view?.summary ?? null

  if (highMissing) {
    parts.push(
      `Kayıtların ${formatPercent(effectiveMissing, totalRows)} kadarı boş. Önce veri aktarımını kontrol et; alan kullanılmıyorsa sütunu analizden çıkarmayı değerlendirebilirsin.`,
    )
  } else if (numeric) {
    parts.push(`Doldurma gerekiyorsa medyanı (${formatNumber(numeric.median)}) değerlendirebilirsin.`)
    if (Math.abs(numeric.skewness ?? 0) >= 1 || hasOutliers(column, numeric, view)) {
      parts.push(`Ortalama (${formatNumber(numeric.mean)}) uç değerlerden etkilendiği için medyan daha güvenli olabilir.`)
    } else {
      parts.push(`Ortalama (${formatNumber(numeric.mean)}) medyana yakın; ikisi de makul olabilir.`)
    }
  } else if (column.kind === 'category') {
    const mode = modeValue(dataset, columnIndex)
    if (mode) {
      parts.push(
        `En sık değer '${mode.value}' (${formatPercent(mode.count, column.present)}). Doldurma gerekiyorsa bu değeri ya da ayrı bir 'Bilinmiyor' kategorisini değerlendirebilirsin.`,
      )
    }
  } else if (column.kind === 'text') {
    parts.push('Bu alan isteğe bağlıysa boş bırakabilirsin; uydurulmuş metin analizleri yanıltabilir.')
  } else if (column.kind === 'date') {
    parts.push('Tarihi kaynak kayıttan doğrula. Tahmini bir tarih olayların sırasını değiştirebilir.')
  } else if (column.kind === 'id') {
    parts.push('Kimliği özgün kaynaktan doğrula. Tek bir ortak değer farklı kayıtların birleşmesine neden olabilir.')
  }

  if (!highMissing && missingRatio < 0.05) {
    parts.push(`Oran düşük olduğu için bu ${formatNumber(effectiveMissing)} kaydı analiz dışında bırakmak da bir seçenek.`)
  }

  if (item.variants?.length) {
    const newRate = formatPercent(column.missing + markerCount, totalRows)
    const label = item.variants.length === 1 && markerCount === 1
      ? `'${item.variants[0].value}' işareti`
      : `${formatVariantList(item.variants)} işaretleri`
    parts.push(column.missing
      ? `${label} de eksik sayılırsa oran ${newRate} olur.`
      : `${label} eksiklik anlamına geliyorsa oran ${newRate} olur.`)
  }

  return [fact, parts.join(' ')]
}

function repeatAdvice(dataset: Dataset, item: Finding): [string, string] {
  const listedRows = item.rows.slice(0, 5).map(rowIndex => formatNumber(rowIndex + 1)).join(', ')
  const ellipsis = item.rows.length > 5 ? '…' : ''
  const fact = `${formatNumber(item.rows.length)} kopya · Kayıtlar ${listedRows}${ellipsis}`
  const { groups, extra } = repeatSummary(dataset)
  const remaining = dataset.rows.length - extra
  const action =
    'Bu kayıtların aynı işleme ait olduğunu doğrularsan yalnızca birini tutabilirsin. ' +
    `Veri setinde ${formatNumber(groups)} tekrar grubunda toplam ${formatNumber(extra)} fazladan kayıt var. ` +
    `Her gruptan bir kayıt bırakırsan ${formatNumber(remaining)} satır kalır.`
  return [fact, action]
}

function constantAdvice(dataset: Dataset, item: Finding): [string, string] {
  const column = dataset.columns[item.columns[0]]
  if (!column.present) {
    return [item.detail, 'Kaynak dosya ile aktarımı karşılaştır. Alan kullanılmıyorsa analizden çıkarmayı değerlendir.']
  }
  if (column.missing) {
    return [item.detail, 'Dolu kayıtlar aynı değeri taşıyor. Eksik ve dolu kayıt ayrımı anlamlı olabilir.']
  }
  return [item.detail, 'Bu değer kayıtları ayırt etmiyor. Analiz için gereksizse sütunu kapsamdan çıkarabilirsin.']
}

function outlierAdvice(dataset: Dataset, item: Finding, fallback: string): [string, string] {
  const columnIndex = item.columns[0]
  const column = dataset.columns[columnIndex]
  const view = numericView(dataset, columnIndex)
  const summary = column.numeric ?? view?.summary ?? null
  const numericCount = view?.sorted.length ?? 0
  const ratio = numericCount ? item.rows.length / numericCount : 0
  const skewness = summary?.skewness ?? 0

  let action: string
  if (ratio > 0.05 && skewness >= 1) {
    action =
      'Dağılım sağa çarpık; adayların çoğu gerçek yüksek değerler olabilir. ' +
      'Değerleri gruplara (ör. kategori) göre ya da logaritmik ölçekte incelemeyi değerlendirebilirsin.'
  } else if (item.rows.length <= 5) {
    const decimalComma = dataset.delimiter !== ','
    const sample = item.rows
      .slice(0, 3)
      .map(rowIndex => {
        const raw = dataset.rows[rowIndex][columnIndex].trim()
        const parsed = parseNumericValue(raw, decimalComma)
        return parsed === null ? raw : formatNumber(parsed)
      })
      .join(', ')
    const end = item.rows.length > 3 ? '…' : '.'
    action =
      `Az sayıda aday var: ${sample}${end} ` +
      'Kaynak kaydı ve ölçü birimini kontrol et; giriş hatası doğrulanırsa düzeltebilir, geçerliyse koruyabilirsin.'
  } else {
    action = fallback || checks.find(([key]) => key === 'outlier')![2]
  }

  const rate = formatPercent(item.rows.length, numericCount)
  return [item.detail, `${action} ${rate} oranı dolu kayıtlar üzerinden hesaplandı.`]
}

function equalAdvice(dataset: Dataset, item: Finding): [string, string] {
  const first = dataset.columns[item.columns[0]].name
  const rest = item.columns.slice(1).map(columnIndex => dataset.columns[columnIndex].name)
  const rowCount = formatNumber(dataset.rows.length)
  if (rest.length === 1) {
    return [
      item.detail,
      `'${rest[0]}' sütunu '${first}' ile ${rowCount} kayıtta bire bir aynı. ` +
        `Aynı bilgiyi taşıdıkları doğrulanırsa '${rest[0]}' sütununu analizden çıkarmayı değerlendirebilirsin.`,
    ]
  }
  const others = rest.map(name => `'${name}'`).join(', ')
  return [
    item.detail,
    `${others} sütunları '${first}' ile ${rowCount} kayıtta bire bir aynı. ` +
      'Aynı bilgiyi taşıdıkları doğrulanırsa bu sütunları analizden çıkarmayı değerlendirebilirsin.',
  ]
}

export function advice(dataset: Dataset, check: Check, item: Finding, fallback: string): [string, string] {
  switch (check) {
    case 'missing': return missingAdvice(dataset, item)
    case 'repeat': return repeatAdvice(dataset, item)
    case 'constant': return constantAdvice(dataset, item)
    case 'outlier': return outlierAdvice(dataset, item, fallback)
    case 'equal': return equalAdvice(dataset, item)
  }
}
