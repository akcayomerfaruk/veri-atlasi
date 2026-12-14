import { usePreviewMotion } from './preview/usePreviewMotion'
import { useMemo, useState } from 'react'
import { Columns3, RotateCcw, Funnel, Table2, X } from 'lucide-react'
import type { Dataset } from '../data/types'
import { sortPreview, type PreviewSort } from '../data/sorting'
import { PreviewPagination } from './preview/PreviewPagination'
import { PreviewTable } from './preview/PreviewTable'
import { formatNumber } from '../data/format'
import { getMatches, operatorLabel, ruleValue, type Filters } from '../data/filters'
import { FilterDialog } from './preview/FilterDialog'
import { ColumnVisibilityDialog } from './preview/ColumnVisibilityDialog'
import './preview/preview.css'

export function DatasetPreview({ dataset }: { dataset: Dataset }) {
  const motion = usePreviewMotion()
  const [resetKey, setResetKey] = useState(0)
  const [pageSize, setPageSize] = useState(10)
  const [sort, setSort] = useState<PreviewSort | null>(null)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<Set<number> | null>(null)
  const [filter, setFilter] = useState<Filters | null>(null)
  const [panel, setPanel] = useState<'columns' | 'filter' | null>(null)
  const matches = useMemo(() => getMatches(dataset, filter), [dataset, filter])
  const allColumns = dataset.columns.map((_, index) => index)
  const visible = selected ? allColumns.filter((index) => selected.has(index)) : allColumns
  const total = matches?.length ?? dataset.rows.length
  const ordered = useMemo(() => sortPreview(dataset, matches, sort), [dataset, matches, sort])
  const first = page * pageSize
  const end = Math.min(first + pageSize, total)
  const rowIndexes = ordered?.slice(first, end) ?? Array.from({ length: end - first }, (_, index) => first + index)

  function resetPreview() {
    motion.capture(0)
    setPage(0)
    setPageSize(10)
    setSort(null)
    setFilter(null)
    setSelected(null)
    setResetKey(key => key + 1)
  }

  function changeSort(column: number) {
    motion.capture(0)
    setSort(sort?.column !== column ? { column, direction: 'ascending' }
      : sort.direction === 'ascending' ? { column, direction: 'descending' } : null)
    setPage(0)
  }

  function changeSelection(next: Set<number>) {
    motion.capture(0)
    if (sort && !next.has(sort.column)) { setSort(null); setPage(0) }
    setSelected(next.size === allColumns.length ? null : next)
    setPanel(null)
  }

  function changeFilter(next: Filters | null) {
    motion.capture(0)
    setFilter(next)
    setPage(0)
    setPanel(null)
  }

  return (
    <section className="panel preview-panel" aria-labelledby="preview-title">
      <header className="panel-header preview-heading">
        <div className="heading-with-icon">
          <Table2 size={20} className="panel-icon" aria-hidden="true" />
          <div>
            <h2 id="preview-title">Veri önizleme</h2>
            <p>{formatNumber(dataset.rows.length)} kayıt · {formatNumber(visible.length)} sütun</p>
          </div>
        </div>
        <div className="preview-controls">
          <button type="button" className="secondary-button reset-preview" aria-label="Önizlemeyi sıfırla"
            onClick={resetPreview} disabled={!sort && !filter && !selected && page === 0 && pageSize === 10}>
            <RotateCcw size={16} aria-hidden="true" /> Sıfırla
          </button>
          <button type="button" className="secondary-button" onClick={() => setPanel('columns')}>
            <Columns3 size={16} aria-hidden="true" />{selected ? `Sütunlar (${formatNumber(visible.length)}/${formatNumber(allColumns.length)})` : 'Sütunlar'}
          </button>
          <button type="button" className="secondary-button" onClick={() => setPanel('filter')}>
            <Funnel size={16} aria-hidden="true" />{filter ? 'Filtreyi düzenle' : 'Filtre ekle'}
          </button>
        </div>
      </header>
      <div ref={motion.ref}>
        {filter ? (
          <div className="preview-filter-summary">
            {filter.rules.length > 1 && <strong>{filter.mode === 'all' ? 'Tümü' : 'Herhangi biri'}</strong>}
            {filter.rules.map((rule, i) => {
              const column = dataset.columns[rule.column]
              const caption = [column.name, operatorLabel(column.kind, rule.operator), ruleValue(rule)].filter(Boolean).join(' · ')
              return <button key={i} type="button" className="filter-pill"
                aria-label={filter.rules.length === 1 ? 'Önizleme filtresini kaldır' : caption + ' koşulunu kaldır'}
                onClick={() => changeFilter(filter.rules.length === 1 ? null : { ...filter, rules: filter.rules.filter((_, j) => j !== i) })}>
                <span>{caption}</span><X size={15} aria-hidden="true" />
              </button>
            })}
            {filter.rules.length > 1 && <button className="plain-button" onClick={() => changeFilter(null)}>Filtreleri temizle</button>}
            <p role="status">{formatNumber(dataset.rows.length)} kayıttan {formatNumber(total)} kayıt eşleşti.</p>
          </div>
        ) : null}
        <PreviewTable key={resetKey} dataset={dataset} visible={visible} rows={rowIndexes} sort={sort}
          onSort={changeSort} onClear={() => changeFilter(null)} />
      </div>
      <PreviewPagination total={total} page={page} size={pageSize} onPage={next => { motion.capture(next - page); setPage(next) }}
        onSize={size => { motion.capture(0); setPageSize(size); setPage(0) }} />
      {panel === 'columns' ? (
        <ColumnVisibilityDialog dataset={dataset} visible={visible} onApply={changeSelection} onDismiss={() => setPanel(null)} />
      ) : null}
      {panel === 'filter' ? (
        <FilterDialog dataset={dataset} initial={filter} onApply={changeFilter} onDismiss={() => setPanel(null)} />
      ) : null}
    </section>
  )
}
