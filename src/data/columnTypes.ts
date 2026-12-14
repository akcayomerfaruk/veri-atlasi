import type { ColumnKind, ColumnProfile, Dataset, Workspace } from './types'

export const labels: Record<ColumnKind, string> = {
  number: 'Sayısal', category: 'Kategorik', id: 'Kimlik', date: 'Tarih', text: 'Metin', empty: 'Boş',
}

// Calendar dates only. Reject impossible days and ambiguous mixed formats.
export function dateKey(value: string) {
  const local = /^(\d{2})[.\/](\d{2})[.\/](\d{4})$/.exec(value)
  if (local && value[2] !== value[5]) return null
  const iso = local ? local[3] + '-' + local[2] + '-' + local[1] : value
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const time = Date.parse(iso + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(iso) ? iso : null
}

function hasIdentityName(name: string) {
  const normalized = name.replaceAll('İ', 'I').trim()
  const token = /^(id|no|numara(sı)?|kod(u)?|code|identifier)$/i
  if (normalized.split(/[\s_-]+/).some(part => token.test(part))) return true

  // Only match a final compound token so Paid, NumberOfItems and OrderIdCount stay measurements.
  const parts = normalized.split(/[\s_-]+|(?<=[\p{Ll}\d])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u)
  const last = parts[parts.length - 1]
  return parts.length > 1 && (token.test(last) || /^number$/i.test(last))
}

export function inferKind(name: string, values: Map<string, number>, present: number, numeric: boolean): ColumnKind {
  if (!present) return 'empty'
  const first = values.keys().next().value!
  const dateFormat = (value: string) => value[4] === '-' ? 'iso' : value[2]
  const ratio = values.size / present
  let dates = true, codes = true, short = true
  for (const value of values.keys()) {
    if (dates && (dateFormat(value) !== dateFormat(first) || !dateKey(value))) dates = false
    if (codes && !/^(?:[a-z]+[-_]?\d+|0\d+)$/i.test(value)) codes = false
    if (value.length > 64 || value.split(/\s+/, 6).length > 5) short = false
  }
  if (dates) return 'date'
  if (ratio >= .9 && short && (hasIdentityName(name) || (codes && present >= 5))) return 'id'
  if (numeric) return 'number'
  if (short && (ratio <= .5 || /^(true|false|yes|no|evet|hayır)$/i.test(first) &&
    [...values.keys()].every(v => /^(true|false|yes|no|evet|hayır)$/i.test(v)))) return 'category'
  return 'text'
}

export function availableKinds(column: ColumnProfile): ColumnKind[] {
  if (!column.present) return []
  const kinds: ColumnKind[] = ['category', 'text', 'id']
  if (column.numericCandidate) kinds.unshift('number')
  if (column.inferred === 'date') kinds.unshift('date')
  return kinds
}

export function applyKinds(source: Dataset, overrides: Workspace['overrides']): Dataset {
  if (!overrides) return source
  const columns = source.columns.map((column, index) => {
    const kind = overrides[index]
    if (!kind || !availableKinds(column).includes(kind)) return column
    return { ...column, kind, numeric: kind === 'number' ? column.numericCandidate : null }
  })
  return { ...source, columns }
}
