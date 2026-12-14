import { useMemo, useState } from 'react'
import { PreviewTable } from './preview/PreviewTable'
import { PreviewPagination } from './preview/PreviewPagination'
import { sortPreview, type PreviewSort } from '../data/sorting'
import type { Dataset } from '../data/types'

export function FindingRecords({ dataset, rows, columns }: {dataset: Dataset; rows: number[]; columns: number[]}) {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)
  const [sort, setSort] = useState<PreviewSort | null>(null)
  const ordered = useMemo(() => sortPreview(dataset, rows, sort) ?? rows, [dataset, rows, sort])
  const visible = [...columns, ...dataset.columns.map((_, i) => i).filter(i => !columns.includes(i))]
  return <section className="panel preview-panel finding-records">
    <h2>İlgili kayıtlar</h2>
    <PreviewTable dataset={dataset} visible={visible} rows={ordered.slice(page * size, (page + 1) * size)}
      sort={sort} onSort={column => {
        setPage(0)
        setSort(sort?.column !== column ? { column, direction: 'ascending' }
          : sort.direction === 'ascending' ? { column, direction: 'descending' } : null)
      }}/>
    <PreviewPagination total={rows.length} page={page} size={size} onPage={setPage} onSize={value => { setSize(value); setPage(0) }}/>
  </section>
}
