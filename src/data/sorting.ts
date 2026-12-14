import { dateKey } from './columnTypes'
import { parseNumericValue } from './profile'
import type { Dataset } from './types'

export interface PreviewSort {
  column: number
  direction: 'ascending' | 'descending'
}

const textOrder = new Intl.Collator('tr', { numeric: true })

// Sort only matching row indices. Stable ties preserve the CSV order.
export function sortPreview(dataset: Dataset, matches: number[] | null, sort: PreviewSort | null) {
  if (!sort) return matches
  const { column, direction } = sort
  const kind = dataset.columns[column].kind
  const sign = direction === 'ascending' ? 1 : -1
  const rows = matches ?? dataset.rows.map((_, index) => index)
  const keyed = rows.map(index => {
    const text = dataset.rows[index][column].trim()
    const key = !text ? null : kind === 'number' ? parseNumericValue(text, dataset.delimiter !== ',')
      : kind === 'date' ? dateKey(text) : text
    return { index, key }
  })
  keyed.sort(({ key: a }, { key: b }) => {
    if (a == null || b == null) return Number(a == null) - Number(b == null)
    return sign * (typeof a === 'number' && typeof b === 'number' ? a - b : textOrder.compare(String(a), String(b)))
  })
  return keyed.map(row => row.index)
}
