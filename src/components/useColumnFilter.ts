import { useState } from 'react'
import { columnKindLabel, foldSearch } from '../data/format'
import type { Dataset } from '../data/types'

export function useColumnFilter(dataset: Dataset, initial?: { query: string; kind: string }) {
  const [query, setQuery] = useState(initial?.query ?? '')
  const [requested, setKind] = useState(initial?.kind ?? 'all')
  const kinds = new Map(dataset.columns.map(item => [item.kind, columnKindLabel(item)]))
  const options = [{ value: 'all', label: 'Tüm türler' },
    ...Array.from(kinds, ([value, label]) => ({ value, label }))]
  const kind = options.some(option => option.value === requested) ? requested : 'all'
  const needle = foldSearch(query)
  const matches = dataset.columns.map((item, index) => ({ item, index })).filter(({ item }) =>
    (kind === 'all' || item.kind === kind) && foldSearch(item.name).includes(needle))
  return { query, setQuery, kind, setKind, options, matches }
}
