import { dateKey } from './columnTypes'
import { integerBins } from './profile'
import { formatNumber } from './format'
import type { ChartBar, Dataset } from './types'

const collator = new Intl.Collator('tr')

export function compareFrequency(a: ChartBar, b: ChartBar) {
  return b.count - a.count || collator.compare(a.label, b.label)
}

export function valueCounts(dataset: Dataset, index: number) {
  const counts = new Map<string, number>()
  for (const row of dataset.rows) {
    const value = row[index].trim()
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return counts
}

export function frequencies(dataset: Dataset, index: number, minimum = 1) {
  const items: ChartBar[] = []
  for (const [label, count] of valueCounts(dataset, index)) {
    if (count >= minimum) items.push({ label, count })
  }
  return items.sort(compareFrequency)
}

export function groupCategories(bars: ChartBar[]) {
  // Frequencies are descending. Combine the smallest shares first.
  const total = bars.reduce((sum, bar) => sum + bar.count, 0)
  let start = bars.length
  let count = 0
  while (start > 0) {
    const next = bars[start - 1].count
    if (next * 100 >= total * 4 || (count + next) * 10 > total) break
    count += next
    start--
  }
  if (bars.length - start < 2) return { groups: bars, rest: [] }
  const rest = bars.slice(start)
  const groups = [...bars.slice(0, start), { label: 'Diğer (' + formatNumber(rest.length) + ')', count }]
  return { groups, rest }
}

export function calendar(bars: ChartBar[]) {
  const days = new Map<string, number>()
  const months = new Map<string, number>()
  const weekdays = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(label => ({ label, count: 0 }))
  for (const bar of bars) {
    const iso = dateKey(bar.label)!
    const month = iso.slice(0, 7)
    days.set(iso, (days.get(iso) ?? 0) + bar.count)
    months.set(month, (months.get(month) ?? 0) + bar.count)
    weekdays[(new Date(iso).getUTCDay() + 6) % 7].count += bar.count
  }
  const ordered = (counts: Map<string, number>) => Array.from(counts.keys()).sort()
    .map(label => ({ label, count: counts.get(label)! }))
  return { days: ordered(days), months: ordered(months), weekdays }
}

// Bound the number of intervals even when dates are years apart.
export function timelineBins(items: ChartBar[], monthly: boolean) {
  const toIndex = (iso: string) => monthly
    ? Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1
    : Date.parse(iso) / 86400000
  const format = (index: number) => monthly
    ? String(Math.floor(index / 12)).padStart(4, '0') + '-' + String(index % 12 + 1).padStart(2, '0')
    : new Date(index * 86400000).toISOString().slice(0, 10)
  const first = toIndex(items[0].label)
  const last = toIndex(items[items.length - 1].label)
  const length = last - first + 1
  const step = Math.ceil(length / 32)
  const bins = Array.from({ length: Math.ceil(length / step) }, (_, i) => {
    const from = first + step * i
    const until = Math.min(last, from + step - 1)
    return { label: format(from) + (until === from ? '' : ' – ' + format(until)), count: 0 }
  })
  for (const item of items) bins[Math.floor((toIndex(item.label) - first) / step)].count += item.count
  return bins
}

export function lengthBars(counts: Map<number, number>): ChartBar[] {
  const lengths = [...counts.keys()].sort((a, b) => a - b)
  if (lengths.length <= 12) return lengths.map(n => ({ label: formatNumber(n), count: counts.get(n)! }))
  const min = lengths[0]
  const { size, bars } = integerBins(min, lengths[lengths.length - 1])
  for (const [n, count] of counts) bars[Math.floor((n - min) / size)].count += count
  return bars
}

// Aggregate the step path to screen resolution, but query the exact samples on hover.
export function cumulativeCount(sorted: number[], value: number) {
  let low = 0, high = sorted.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (sorted[mid] <= value) low = mid + 1
    else high = mid
  }
  return low
}
