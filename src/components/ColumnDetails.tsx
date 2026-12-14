import { useMemo, useState } from 'react'
import { BarChart3, CircleCheck, Fingerprint, Minus, NotebookPen } from 'lucide-react'
import { describeNumericDistribution } from '../data/exploration'
import { columnKindLabel, formatNumber, formatPercent } from '../data/format'
import { availableKinds, labels } from '../data/columnTypes'
import { columnStatistics } from '../data/columnStatistics'
import { ColumnSummary, EmptyColumn, IdentityDetails } from './ColumnSummary'
import { ColumnBrowser } from './ColumnBrowser'
import { ConfirmationDialog } from './ConfirmationDialog'
import { columnIcons } from './columnIcons'
import './columns.css'
import { SelectBox } from './SelectBox'
import type { ColumnKind, Dataset } from '../data/types'
import { ColumnBoxPlot, DistributionChart } from './DistributionChart'

export function ColumnDetails({ dataset, selected, onSelect, override, onKind, noteCount, onNotes }: {
  noteCount: number
  onNotes: () => void
  override?: ColumnKind
  onKind: (kind: ColumnKind | 'auto') => void
  dataset: Dataset
  selected: number
  onSelect: (index: number) => void
}) {
  const column = dataset.columns[selected]
  const ColumnIcon = columnIcons[column.kind]
  const viewKey = selected + '-' + column.kind
  const metrics = [
    { label: 'Dolu', icon: CircleCheck, tone: '', count: column.present, caption: formatPercent(column.present, dataset.rows.length) + ' doluluk' },
    { label: 'Eksik', icon: Minus, tone: 'amber', count: column.missing, caption: formatPercent(column.missing, dataset.rows.length) + ' eksik' },
    { label: 'Benzersiz', icon: Fingerprint, tone: 'violet', count: column.unique,
      caption: column.present ? formatPercent(column.unique, column.present) + ' benzersizlik' : '—' },
  ]
  const distribution = useMemo(() => describeNumericDistribution(dataset, selected, { includeRows: true }), [dataset, selected])
  const stats = useMemo(() => columnStatistics(dataset, selected), [dataset, selected])
  const kinds = availableKinds(column)
  const selectedKind = override && kinds.includes(override) ? override : column.inferred
  const [pending, setPending] = useState<{ datasetId: string; columnIndex: number; kind: ColumnKind } | null>(null)
  const pendingKind = pending?.datasetId === dataset.id && pending.columnIndex === selected ? pending.kind : null

  return (
    <div className="detail-layout">
      <ColumnBrowser dataset={dataset} selected={selected} onSelect={onSelect} />
      <section className="column-inspector" aria-labelledby="column-detail-title">
        <div className="panel column-profile">
          <header className="column-profile-heading">
            <span className="column-identity-icon"><ColumnIcon size={22} aria-hidden="true" /></span>
            <h2 key={viewKey} id="column-detail-title" translate="no">{column.name}</h2>
            <button type="button" className="secondary-button column-notes" onClick={onNotes}
              aria-label={column.name + ' notları (' + noteCount + ')'}>
              <NotebookPen size={16} aria-hidden="true" /> Notlar <span>{formatNumber(noteCount)}</span>
            </button>
            {column.present ? <SelectBox<ColumnKind> label="Sütun türü" searchable={false}
              value={selectedKind}
              onChange={value => {
                if (value !== selectedKind) setPending({ datasetId: dataset.id, columnIndex: selected, kind: value })
              }}
              options={kinds.map(value => ({
                value,
                label: value === column.inferred ? `${labels[value]} (Otomatik)` : labels[value],
              }))} /> : <span className="column-kind">Boş</span>}
          </header>
          <dl className="column-stats" key={viewKey}>
            {metrics.map(({ label, icon: Icon, tone, count, caption }) => (
              <div className="metric" key={label}>
                <dt><span className={'metric-icon ' + tone}><Icon size={16} aria-hidden="true" /></span>{label}</dt>
                <dd>{formatNumber(count)}</dd>
                <dd className="metric-caption">{caption}</dd>
              </div>
            ))}
          </dl>
        </div>
        {stats.type === 'empty' ? <EmptyColumn rows={dataset.rows.length} /> :
          stats.type === 'id' ? <IdentityDetails key={viewKey} stats={stats} /> :
          <section key={viewKey} className="panel inspector-chart" aria-labelledby="inspector-distribution-title">
          <header className="inspector-section-heading">
            <div>
              <h3 id="inspector-distribution-title">Değer dağılımı</h3>
              <p>{columnKindLabel(column)} · {formatNumber(column.present)} dolu kayıt</p>
            </div>
            <BarChart3 size={19} className="panel-icon" aria-hidden="true" />
          </header>
          <ColumnSummary stats={stats} total={column.present} />
          <DistributionChart dataset={dataset} index={selected} detailed distribution={distribution}
            prepared={stats} />
          </section>}
        {stats.type === 'text' && <section key={'examples-' + viewKey} className="panel text-examples">
          <h3>Örnek değerler</h3>
          <ul>{stats.examples.map(item => <li key={item.label} translate="no">{item.label}</li>)}</ul>
        </section>}
        {distribution ? <ColumnBoxPlot key={'box-' + viewKey} column={column} distribution={distribution} /> : null}
      </section>
      {pendingKind ? (
        <ConfirmationDialog
          title="Sütun türü değiştirilsin mi?"
          confirmLabel="Türü değiştir"
          tone="primary"
          onDismiss={() => setPending(null)}
          onConfirm={() => {
            onKind(pendingKind === column.inferred ? 'auto' : pendingKind)
            setPending(null)
          }}
        >
          <strong translate="no">{column.name}</strong> sütununun türü{' '}
          <strong>{labels[selectedKind]}</strong> yerine{' '}
          <strong>{labels[pendingKind]}</strong> olarak değiştirilecek. Dağılım grafikleri, özet istatistikler, filtreler ve veri bulguları bu türe göre güncellenir.
        </ConfirmationDialog>
      ) : null}
    </div>
  )
}
