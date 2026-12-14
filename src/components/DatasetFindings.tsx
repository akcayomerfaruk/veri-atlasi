import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  ChartNoAxesColumn,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  CircleMinus,
  Columns3,
  Copy,
  Files,
  Lightbulb,
  ListFilter,
  NotebookPen,
  Percent,
  Rows3,
} from 'lucide-react'
import {
  checks,
  isOutlierColumn,
  type Check,
  type Finding,
} from '../data/findings'
import { formatNumber, formatPercent } from '../data/format'
import { advice } from '../data/findingAdvice'
import { describeNumericDistribution } from '../data/exploration'
import { outlierBounds, parseNumericValue } from '../data/profile'
import type { Dataset } from '../data/types'
import { ColumnBoxPlot } from './DistributionChart'
import { HintButton } from './Tooltip'
import { SelectBox } from './SelectBox'
import { FindingRecords } from './FindingRecords'
import { FindingsSummary } from './FindingsSummary'
import { useFindings } from './useFindings'
import './findings.css'

type Props = {
  dataset: Dataset
  inspect: (index: number) => void
  note: (index: number | null) => void
}

const icons = {
  missing: CircleMinus,
  repeat: Copy,
  constant: Columns3,
  outlier: ChartNoAxesColumn,
  equal: Files,
}


const tips: Record<Check, string> = {
  missing: 'Tamamen boş sütunlar hem eksik sayısından hem toplam hücre sayısından çıkarılır.',
  repeat: 'Tüm alanları bire bir aynı olan satırlar bir gruptur. İlkinden sonraki kayıtlar fazladan tekrardır.',
  outlier: 'Alt ve üst çeyreklerden çeyrekler arası açıklığın 1,5 katından daha uzak değerler inceleme adayıdır.',
  constant: 'Tek farklı dolu değeri olan sütun sabit sayılır. Tamamen boş sütunlar ayrı sayılır.',
  equal: 'Dolu içeriği bulunan sütunların tüm satırları özgün yazımlarıyla karşılaştırılır.',
}

const headings: Record<Check, string> = {
  missing: 'Eksiklik dağılımı',
  repeat: 'Tekrar grupları',
  constant: 'Sütunların doluluk durumu',
  outlier: 'Adayların dağılımı',
  equal: 'Eşleşen sütunlar',
}

function eligible(data: Dataset, key: Check) {
  if (key === 'outlier') {
    return data.columns.filter((_, index) => isOutlierColumn(data, index)).length
  }
  if (key === 'missing') {
    return data.columns.filter(column => column.present).length
  }
  if (key === 'equal' && data.columns.filter(column => column.present).length < 2) {
    return 0
  }
  if (key === 'repeat' && data.rows.length < 2) {
    return 0
  }
  return data.columns.length
}

function summary(data: Dataset, key: Check, items: Finding[]): [string, string][] {
  const total = items.reduce((sum, item) => sum + item.rows.length, 0)
  const columns = new Set(items.flatMap(item => item.columns)).size
  const count = eligible(data, key)

  if (key === 'missing') {
    return [
      ['Eksik hücre', formatNumber(total)],
      ['Etkilenen sütun', formatNumber(columns)],
      ['Eksiklik oranı', count ? formatPercent(total, count * data.rows.length) : '—'],
    ]
  }
  if (key === 'repeat') {
    return [
      ['Tekrar grubu', formatNumber(items.length)],
      ['Fazladan tekrar', formatNumber(data.duplicateRows)],
      ['İlgili kayıt', formatNumber(total)],
    ]
  }
  if (key === 'constant') {
    const empty = data.columns.filter(column => !column.present).length
    return [
      ['Tamamen boş', formatNumber(empty)],
      ['Sabit değerli', formatNumber(items.length - empty)],
      ['Toplam sütun', formatNumber(count)],
    ]
  }
  if (key === 'outlier') {
    return [
      ['Aykırı değer adayı', formatNumber(total)],
      ['Etkilenen sütun', formatNumber(columns)],
      ['İncelenen sütun', formatNumber(count)],
    ]
  }
  return [
    ['Bulgu', formatNumber(items.length)],
    ['Etkilenen sütun', formatNumber(columns)],
    ['Toplam kayıt', formatNumber(data.rows.length)],
  ]
}

function Review({ item, message, dataset, note, inspect }: Props & { item: Finding; message: string[] }) {
  const [fact, action] = message
  return (
    <section className="panel review-card">
      <header>
        <h2>{item.title}</h2>
        {item.columns.length === 1 && (
          <button type="button" className="secondary-button" onClick={() => note(item.columns[0])}>
            <NotebookPen size={16} aria-hidden="true" />
            Sütuna not al
          </button>
        )}
      </header>
      <p>{fact}</p>
      <div className="review-advice">
        <Lightbulb size={19} />
        <div>
          <strong>Ne yapabilirsin?</strong>
          <p>{action}</p>
        </div>
      </div>
      <div className="review-links">
        {item.columns.map(columnIndex => (
          <button
            key={columnIndex}
            type="button"
            className="plain-button"
            onClick={() => inspect(columnIndex)}
          >
            Sütuna git · {dataset.columns[columnIndex].name}
            <ArrowUpRight size={15} />
          </button>
        ))}
      </div>
    </section>
  )
}

function FindingTable({
  dataset,
  check,
  items,
  choice,
  onSelect,
}: {
  dataset: Dataset
  check: 'repeat' | 'constant'
  items: Finding[]
  choice: number
  onSelect: (index: number) => void
}) {
  const columns =
    check === 'repeat'
      ? ['Grup', 'Kayıt numaraları', 'Toplam', 'Fazladan']
      : ['Sütun', 'Durum', 'Benzersiz', 'Doluluk']

  return (
    <table className="finding-grid">
      <thead>
        <tr>
          {columns.map(label => (
            <th scope="col" key={label}>{label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((entry, index) => {
          const column = dataset.columns[entry.columns[0]]
          return (
            <tr key={index} data-active={choice === index} onClick={() => onSelect(index)}>
              <td>
                <button
                  type="button"
                  aria-pressed={choice === index}
                >
                  {check === 'repeat' ? formatNumber(index + 1) : entry.title}
                </button>
              </td>
              {check === 'repeat' ? (
                <>
                  <td>
                    {entry.rows
                      .slice(0, 5)
                      .map(rowIndex => formatNumber(rowIndex + 1))
                      .join(', ')}
                    {entry.rows.length > 5 && '…'}
                  </td>
                  <td>{formatNumber(entry.rows.length)}</td>
                  <td>{formatNumber(entry.rows.length - 1)}</td>
                </>
              ) : (
                <>
                  <td>{column.present ? 'Sabit' : 'Tamamen boş'}</td>
                  <td>{formatNumber(column.unique)}</td>
                  <td>{formatPercent(column.present, dataset.rows.length)}</td>
                </>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function FindingList({
  dataset,
  check,
  items,
  choice,
  chart,
  onSelect,
}: {
  dataset: Dataset
  check: Check
  items: Finding[]
  choice: number
  chart: boolean
  onSelect: (index: number) => void
}) {
  return (
    <>
      {items.map((entry, index) => {
        const column = dataset.columns[entry.columns[0]]
        const denominator = check === 'outlier' ? column.present : dataset.rows.length
        return (
          <button
            key={index}
            type="button"
            aria-pressed={choice === index}
            className={chart ? 'finding-bar' : 'finding-line'}
            onClick={() => onSelect(index)}
          >
            <strong>{entry.title}</strong>
            {chart ? (
              <>
                <span className="finding-track">
                  <i style={{ width: `${(100 * entry.rows.length) / denominator}%` }} />
                </span>
                <span>{formatNumber(entry.rows.length)}</span>
                <b>{formatPercent(entry.rows.length, denominator)}</b>
              </>
            ) : (
              <span>{entry.detail}</span>
            )}
            <ChevronRight size={15} />
          </button>
        )
      })}
    </>
  )
}

function Analysis({ group, items, ...props }: Props & { group: typeof checks[number]; items: Finding[] }) {
  const { dataset } = props
  const [key, title, fallback] = group
  const [choice, setChoice] = useState(0)
  const [direction, setDirection] = useState('all')
  const [limit, setLimit] = useState(25)
  const item = items[choice]
  const column = dataset.columns[item?.columns[0]]
  const Icon = icons[key]
  const stats = summary(dataset, key, items)
  const distribution = useMemo(
    () => (key === 'outlier' && item ? describeNumericDistribution(dataset, item.columns[0]) : null),
    [dataset, key, item],
  )
  const rows = useMemo(() => {
    if (!item) return []
    if (key === 'equal' || key === 'constant') {
      return dataset.rows.map((_, index) => index)
    }
    if (direction === 'all' || !column?.numeric) {
      return item.rows
    }
    const bounds = outlierBounds(column.numeric, distribution?.values.length ?? column.present)
    if (!bounds) return item.rows
    return item.rows.filter(rowIndex => {
      const value = parseNumericValue(
        dataset.rows[rowIndex][item.columns[0]].trim(),
        dataset.delimiter !== ',',
      )
      return value !== null && (direction === 'low' ? value < bounds.lowerFence : value > bounds.upperFence)
    })
  }, [dataset, item, key, direction, column])
  const chart = key === 'missing' || key === 'outlier'
  const visibleItems = items.slice(0, limit)

  return (
    <div className="finding-stack">
      <section className="panel column-profile" aria-label="Kalite özeti">
        <header className="column-profile-heading">
          <span className="column-identity-icon">
            <Icon size={21} />
          </span>
          <h2>{title}</h2>
          <HintButton className="statistic-hint" label={`${title} hakkında bilgi`} text={tips[key]}>
            <CircleHelp size={18} />
          </HintButton>
        </header>
        <dl className="column-stats">
          {stats.map(([label, value], index) => {
            const Symbol =
              index === 0 ? Rows3 : index === 1 ? Columns3 : key === 'missing' ? Percent : ListFilter
            const tone = ['amber', 'green', 'violet'][index]
            return (
              <div className="metric" key={label}>
                <dt>
                  <span className={`metric-icon ${tone}`}>
                    <Symbol size={16} />
                  </span>
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            )
          })}
        </dl>
      </section>

      {!item ? (
        <section className="panel finding-empty">
          <CheckCircle2 size={30} />
          <h2>{eligible(dataset, key) ? 'Bu kontrolde bulgu yok' : 'Kontrol için yeterli veri yok'}</h2>
          <p>
            {key === 'outlier'
              ? 'IQR için en az dört dolu sayısal değer ve pozitif çeyrekler arası açıklık gerekir.'
              : `${formatNumber(dataset.rows.length)} kayıt · ${formatNumber(dataset.columns.length)} sütun`}
          </p>
        </section>
      ) : (
        <>
          <section className="panel review-card">
            <header>
              <h2>{headings[key]}</h2>
              <span className="finding-count">{formatNumber(items.length)}</span>
            </header>
            {key === 'missing' && (
              <p>
                Tamamen boş sütunlar hariç · {formatNumber(eligible(dataset, key))} sütun üzerinden
                hesaplandı.
              </p>
            )}
            <div className="finding-rows soft-scroll">
              {key === 'repeat' || key === 'constant' ? (
                <FindingTable
                  dataset={dataset}
                  check={key}
                  items={visibleItems}
                  choice={choice}
                  onSelect={setChoice}
                />
              ) : (
                <FindingList
                  dataset={dataset}
                  check={key}
                  items={visibleItems}
                  choice={choice}
                  chart={chart}
                  onSelect={index => {
                    setChoice(index)
                    setDirection('all')
                  }}
                />
              )}
              {limit < items.length && (
                <button
                  type="button"
                  className="plain-button"
                  onClick={() => setLimit(limit + 25)}
                >
                  Daha fazla göster
                </button>
              )}
            </div>
          </section>

          <div className="finding-stack section-enter" key={choice}>
            {key === 'equal' && (
              <section className="panel review-card">
                <h2>%100 eşleşme · {formatNumber(dataset.rows.length)} kayıt</h2>
                <div className="finding-rows soft-scroll">
                  <table className="finding-grid">
                    <thead>
                      <tr>
                        {item.columns.map(columnIndex => (
                          <th scope="col" key={columnIndex}>{dataset.columns[columnIndex].name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.rows.slice(0, 3).map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {item.columns.map(columnIndex => (
                            <td key={columnIndex}>{row[columnIndex] || '—'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {distribution && <ColumnBoxPlot column={column} distribution={distribution} />}

            <Review {...props} item={item} message={advice(dataset, key, item, fallback)} />

            {distribution && (
              <div className="finding-tabs">
                {[
                  ['all', 'Tümü'],
                  ['low', 'Alt sınırın altı'],
                  ['high', 'Üst sınırın üstü'],
                ]
                  .filter(
                    ([value]) =>
                      value !== 'low' ||
                      !(
                        column?.numeric &&
                        distribution.boxPlot &&
                        column.numeric.min >= 0 &&
                        distribution.boxPlot.lowerFence < 0
                      ),
                  )
                  .map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={direction === value}
                      onClick={() => setDirection(value)}
                    >
                      {label}
                    </button>
                  ))}
              </div>
            )}

            {rows.length ? (
              <FindingRecords key={direction} dataset={dataset} columns={item.columns} rows={rows} />
            ) : (
              <p>Bu yönde aday bulunamadı.</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export function DatasetFindings(props: Props) {
  const { report, failed, retry } = useFindings(props.dataset)
  const [selected, setSelected] = useState<Check>('missing')
  const [filter, setFilter] = useState('all')

  if (failed) {
    return (
      <button type="button" className="secondary-button" onClick={retry}>
        Analizi yeniden dene
      </button>
    )
  }
  if (!report) {
    return <p role="status">Bulgular inceleniyor…</p>
  }

  const eligibleCount = checks.filter(([key]) => eligible(props.dataset, key) > 0).length
  const visible = checks.filter(([key]) => {
    if (filter === 'all') return true
    if (filter === 'found') return report[key].length > 0
    return !report[key].length && eligible(props.dataset, key) > 0
  })
  const current = visible.find(([key]) => key === selected) ?? visible[0]

  return (
    <>
      <FindingsSummary
        dataset={props.dataset}
        report={report}
        eligibleCount={eligibleCount}
        selected={current?.[0]}
        onSelectCheck={key => {
          if (filter === 'clear') setFilter('all')
          setSelected(key)
        }}
        onInspectColumn={props.inspect}
      />

      <div className="detail-layout findings">
        <aside className="panel finding-nav">
          <header>
            <h2>Kontroller</h2>
            <span className="finding-count">{visible.length}</span>
          </header>
          <SelectBox
            label="Durum"
            value={filter}
            onChange={setFilter}
            searchable={false}
            options={[
              { value: 'all', label: 'Tüm kontroller' },
              { value: 'found', label: 'Bulgu bulunanlar' },
              { value: 'clear', label: 'Bulgu bulunmayanlar' },
            ]}
          />
          <div className="finding-menu soft-scroll">
            {visible.map(([key, label]) => {
              const Icon = icons[key]
              const count = report[key].length
              const active = current?.[0] === key
              const canRun = eligible(props.dataset, key) > 0
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={label}
                  aria-pressed={active}
                  onClick={() => setSelected(key)}
                >
                  <Icon size={18} />
                  <span>
                    {label}
                    <small>
                      {count ? `${formatNumber(count)} bulgu` : canRun ? 'Bulgu yok' : 'Yetersiz veri'}
                    </small>
                  </span>
                  {count ? (
                    <i />
                  ) : canRun ? (
                    <CheckCircle2 size={15} />
                  ) : null}
                </button>
              )
            })}
          </div>
          {current && (
            <div className="finding-mobile">
              <SelectBox
                label="İncelenen kontrol"
                searchable={false}
                value={current[0]}
                options={visible.map(([value, label]) => ({ value, label }))}
                onChange={setSelected}
              />
            </div>
          )}
        </aside>

        {!current ? (
          <section className="panel finding-empty">
            {filter === 'found' ? <CheckCircle2 size={30} /> : <ListFilter size={30} />}
            <h2>{filter === 'found' ? 'Hiçbir kontrolde bulgu yok' : 'Bulgu bulunmayan kontrol yok'}</h2>
            <p>
              {filter === 'found'
                ? 'İncelenen kontrollerin hiçbirinde bulguya rastlanmadı.'
                : 'İncelenen tüm kontrollerde en az bir bulgu yer alıyor.'}
            </p>
          </section>
        ) : (
          <div className="section-enter finding-detail" key={current[0]}>
            <Analysis {...props} items={report[current[0]]} group={current} />
          </div>
        )}
      </div>
    </>
  )
}
