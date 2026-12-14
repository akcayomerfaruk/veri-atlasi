import { labels } from './columnTypes.ts'
import type { ColumnProfile } from './types'

const numbers = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })
const significantNumbers = new Intl.NumberFormat('tr-TR', { maximumSignificantDigits: 3 })

export function formatNumber(value: number) {
  if (!Number.isFinite(value)) return '—'
  if (value !== 0 && Math.abs(value) < 0.01) return significantNumbers.format(value)
  return numbers.format(value)
}

export function formatPercent(value: number, total: number) {
  return `%${formatNumber(total ? 100 * value / total : 0)}`
}

export function foldSearch(value: string) {
  return value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('ı', 'i').trim()
}

export function columnKindLabel({ kind }: ColumnProfile) {
  return labels[kind]
}
