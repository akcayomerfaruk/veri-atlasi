import { useMemo, useState } from 'react'
import { HintButton } from './Tooltip'
import { ArrowUpRight, BarChart3, Columns3, Copy, List, Minus } from 'lucide-react'
import { describeNumericDistribution } from '../data/exploration'
import { columnKindLabel, formatNumber, formatPercent } from '../data/format'
import type { Dataset } from '../data/types'
import { SelectBox } from './SelectBox'
import { DatasetPreview } from './DatasetPreview'
import { DistributionChart } from './DistributionChart'

export function DatasetOverview({ dataset, onInspect }: { dataset: Dataset; onInspect: (index: number) => void }) {
  const [columnIndex, setColumnIndex] = useState(0)
  const column = dataset.columns[columnIndex]
  const distribution = useMemo(() => describeNumericDistribution(dataset, columnIndex), [dataset, columnIndex])
  const columns = dataset.columns.map((item, index) => ({ value: index, label: item.name, detail: columnKindLabel(item) }))
  const rowCount = dataset.rows.length
  const totalCells = rowCount * dataset.columns.length
  const metrics = [
    { label: 'Satır', value: rowCount, caption: 'Toplam kayıt', icon: List, tone: 'violet' },
    { label: 'Sütun', value: dataset.columns.length, caption: 'Toplam alan', icon: Columns3, tone: 'green' },
    { label: 'Eksik hücre', value: dataset.missingCells, caption: `Boş hücre oranı ${formatPercent(dataset.missingCells, totalCells)}`, icon: Minus, tone: 'amber' },
    { label: 'Tekrarlanan satır', value: dataset.duplicateRows, caption: `Tekrar oranı ${formatPercent(dataset.duplicateRows, rowCount)}`, icon: Copy, tone: 'clay' },
  ]
  const quality = [
    { label: 'Dolu hücre', count: totalCells - dataset.missingCells, total: totalCells, tone: 'green' },
    { label: 'Eksik hücre', count: dataset.missingCells, total: totalCells, tone: 'amber' },
    { label: 'Tekrarlanan satır', count: dataset.duplicateRows, total: rowCount, tone: 'clay' },
  ]

  return (
    <>
      <dl className="metrics" aria-label="Veri seti ölçüleri">
        {metrics.map(({ label, value, caption, icon: Icon, tone }) => (
          <div className="metric" key={label}>
            <dt><span className={`metric-icon ${tone}`}><Icon size={16} aria-hidden="true" /></span>{label}</dt>
            <dd>{formatNumber(value)}</dd>
            <dd className="metric-caption">{caption}</dd>
          </div>
        ))}
      </dl>

      <div className="overview-grid">
        <section className="panel distribution-panel" aria-labelledby="distribution-title">
          <header className="panel-header">
            <div>
              <h2 id="distribution-title">Değer dağılımı</h2>
              <p>{columnKindLabel(column)} · {formatNumber(column.present)} dolu kayıt</p>
            </div>
            <div className="distribution-actions">
              <SelectBox label="Dağılım sütunu" value={columnIndex} options={columns} searchPlaceholder="Sütun ara…" onChange={setColumnIndex} />
              <HintButton className="icon-button inspect-column" label="Sütun ayrıntılarını incele"
                text={column.name + ' sütununu incele'} onActivate={() => onInspect(columnIndex)}>
                <ArrowUpRight size={18} aria-hidden="true" />
              </HintButton>
            </div>
          </header>
          <DistributionChart dataset={dataset} index={columnIndex} distribution={distribution} />
        </section>

        <section className="panel quality-panel" aria-labelledby="quality-title">
          <header className="panel-header">
            <div><h2 id="quality-title">Veri kalitesi</h2><p>Doluluk ve tekrar kontrolü</p></div>
            <BarChart3 size={20} className="panel-icon" aria-hidden="true" />
          </header>
          <ul className="quality-list">
            {quality.map(({ label, count, total, tone }) => (
              <li key={label}>
                <div className="quality-label"><span>{label}</span><strong>{formatPercent(count, total)}</strong></div>
                <div className={`quality-track ${tone}`} aria-hidden="true"><i style={{ width: `${100 * count / total}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <DatasetPreview dataset={dataset} />
    </>
  )
}
