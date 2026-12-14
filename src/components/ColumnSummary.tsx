import { StatisticHint } from './StatisticHint'
import { useState } from 'react'
import { CheckCircle2, Fingerprint, Inbox } from 'lucide-react'
import { formatNumber, formatPercent } from '../data/format'
import type { ColumnStatistics } from '../data/columnStatistics'
import { PreviewPagination } from './preview/PreviewPagination'

type Stats<T> = Extract<ColumnStatistics, { type: T }>
const date = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

function Summary({ fields }: { fields: [string, string][] }) {
  return <dl className="inspector-summary">
    {fields.map(([label, value]) => <div key={label}><dt>{label}<StatisticHint label={label} /></dt><dd>{value}</dd></div>)}
  </dl>
}

export function ColumnSummary({ stats, total }: { stats: ColumnStatistics; total: number }) {
  switch (stats.type) {
    case 'number': {
      const n = stats.numeric
      return <Summary fields={[
        ['Ortalama', formatNumber(n.mean)], ['Medyan', formatNumber(n.median)],
        ['Standart sapma', n.standardDeviation === null ? '—' : formatNumber(n.standardDeviation)],
        ['Çarpıklık', n.skewness === null ? '—' : formatNumber(n.skewness)],
        ['Değer aralığı', formatNumber(n.max - n.min)], ['Çeyrekler arası açıklık', formatNumber(n.q3 - n.q1)],
      ]} />
    }
    case 'date': {
      const days = stats.dates.days
      return <Summary fields={[
        ['İlk tarih', date.format(new Date(days[0].label))],
        ['Son tarih', date.format(new Date(days[days.length - 1].label))],
        ['Kayıt olan gün', formatNumber(days.length)],
      ]} />
    }
    case 'category':
      return <Summary fields={[
        ['En sık görülen', stats.modes.length === 1 ? stats.modes[0].label : formatNumber(stats.modes.length) + ' eşit kategori'],
        [stats.modes.length === 1 ? 'Kayıt sayısı' : 'Her birinde', formatNumber(stats.peak)],
        ['Dolu kayıtlardaki payı', formatPercent(stats.peak, total)],
      ]} />
    case 'text':
      return <Summary fields={[
        ['Ortalama karakter', formatNumber(stats.characters)], ['Ortalama kelime', formatNumber(stats.words)],
        ['En uzun metin', formatNumber(stats.longest) + ' karakter'],
      ]} />
    default: return null
  }
}

export function IdentityDetails({ stats }: { stats: Stats<'id'> }) {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)
  const { repeated, extra, involved } = stats
  return <section className="panel inspector-chart preview-panel identity-details" aria-label="Kimlik analizi">
    <header className="inspector-section-heading">
      <h3>Kimlik analizi</h3><Fingerprint className="panel-icon" size={19} aria-hidden="true" />
    </header>
    {repeated.length ? <>
      <Summary fields={[
        ['Tekrarlanan farklı kimlik', formatNumber(repeated.length)], ['Fazladan tekrar', formatNumber(extra)],
        ['Tekrara dahil kayıt', formatNumber(involved)],
      ]} />
      <div className="preview-frame">
        <div className="table-scroll soft-scroll" key={page + '-' + size} tabIndex={0} role="region" aria-label="Tekrarlanan kimlikler">
          <table>
            <thead><tr><th scope="col">Kimlik</th><th scope="col" className="numeric">Kayıt sayısı</th>
              <th scope="col" className="numeric">Fazladan tekrar</th></tr></thead>
            <tbody>{repeated.slice(page * size, (page + 1) * size).map(({ label, count }) =>
              <tr key={label}><th scope="row" translate="no">{label}</th><td className="numeric">{formatNumber(count)}</td>
                <td className="numeric">{formatNumber(count - 1)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      {repeated.length > 10 && <PreviewPagination total={repeated.length} page={page} size={size}
        onPage={setPage} onSize={next => { setPage(0); setSize(next) }} />}
    </> : <p className="identity-ok"><CheckCircle2 size={18} />Dolu kayıtlardaki tüm kimlikler benzersiz.</p>}
  </section>
}

export function EmptyColumn({ rows }: { rows: number }) {
  return <section className="panel inspector-chart empty-column">
    <Inbox size={26} className="panel-icon" aria-hidden="true" />
    <h3>Bu sütun tamamen boş</h3>
    <p>{formatNumber(rows)} kaydın hiçbirinde değer bulunmuyor.</p>
  </section>
}
