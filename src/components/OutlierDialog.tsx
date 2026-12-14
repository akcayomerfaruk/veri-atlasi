import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { formatNumber, formatPercent } from '../data/format'
import type { BoxPlotSummary, Outlier } from '../data/exploration'
import { Dialog } from './Dialog'
import { PreviewPagination } from './preview/PreviewPagination'

interface Props {
  name: string
  total: number
  box: BoxPlotSummary
  rows: Outlier[]
  onDismiss: () => void
}

const precise = new Intl.NumberFormat('tr-TR', { maximumSignificantDigits: 17 })

export function OutlierDialog({ name, total, box, rows, onDismiss }: Props) {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)
  return <Dialog title="Aykırı değer adayları" className="outlier-dialog" animateDismiss onDismiss={onDismiss}
    description={name + ' · ' + formatNumber(rows.length) + ' aday · ' + formatPercent(rows.length, total) + ' (dolu kayıtlar)'}>
    <div className="preview-panel">
      <div className="outlier-limits">
        <span>Alt sınır <strong>{formatNumber(box.lowerFence)}</strong></span>
        <span>Üst sınır <strong>{formatNumber(box.upperFence)}</strong></span>
      </div>
      <div className="preview-frame">
        <div key={page + '-' + size} className="table-scroll soft-scroll" tabIndex={0} role="region" aria-label="Aday kayıtlar">
          <table>
            <thead><tr><th scope="col">Satır</th><th scope="col" className="numeric">Değer</th><th scope="col">Durum</th></tr></thead>
            <tbody>{rows.slice(page * size, (page + 1) * size).map(({ row, value, side }) =>
              <tr key={row}>
                <th scope="row">{formatNumber(row)}</th>
                <td className="numeric">{precise.format(value)}</td>
                <td>{side === 'lower'
                  ? <span><ArrowDown size={14} />Alt sınırın altında</span>
                  : <span><ArrowUp size={14} />Üst sınırın üzerinde</span>}</td>
              </tr>)}</tbody>
          </table>
        </div>
      </div>
      {rows.length > 10 && <PreviewPagination total={rows.length} page={page} size={size} onPage={setPage}
        onSize={next => { setSize(next); setPage(0) }} />}
      <p className="outlier-note">Satır numaraları veri setindeki özgün sırayı gösterir. Adaylar veriden çıkarılmaz.</p>
    </div>
  </Dialog>
}
