import { ChevronRight } from 'lucide-react'
import { OutlierDialog } from './OutlierDialog'
import { StatisticHint } from './StatisticHint'
import './charts.css'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { formatNumber, formatPercent } from '../data/format'
import type { describeNumericDistribution } from '../data/exploration'
import { groupCategories, timelineBins } from '../data/chartData'
import { columnStatistics, type ColumnStatistics } from '../data/columnStatistics'
import { Carousel, type Slide } from './Carousel'
import { Ranking, Shares } from './CategoryCharts'
import { CumulativeChart } from './CumulativeChart'
import type { Dataset, ChartBar } from '../data/types'

type Distribution = ReturnType<typeof describeNumericDistribution>

function countAxis(maximum: number) {
  const approximate = Math.max(1, maximum / 4)
  const magnitude = 10 ** Math.floor(Math.log10(approximate))
  const multiple = [1, 2, 2.5, 5, 10].find((size) => size >= approximate / magnitude) ?? 10
  const step = Math.ceil(multiple * magnitude)
  const ceiling = Math.ceil(maximum / step)
  return Array.from({ length: ceiling + 1 }, (_, index) => (ceiling - index) * step)
}

export function DistributionChart({ dataset, index, distribution, detailed = false, prepared }: {
  dataset: Dataset
  index: number
  distribution: Distribution
  detailed?: boolean
  prepared?: ColumnStatistics
}) {
  const column = dataset.columns[index]
  const slides = useMemo(() => {
    const total = column.present
    const pages: Slide[] = []
    function bars(title: string, items: ChartBar[], discrete = true, timeline = false) {
      pages.push({ title, content: <NumericChart bars={items} total={total} name={column.name} discrete={discrete} timeline={timeline} title={title} /> })
    }
    if (distribution) {
      bars(distribution.discrete ? 'Değer sıklığı' : 'Histogram', distribution.bars, distribution.discrete)
      if (distribution.bars.length > 1) {
        if (!detailed) pages.push({ title: 'Kutu grafiği', content: <ColumnBoxPlot column={column} distribution={distribution} compact /> })
        pages.push({ title: 'Kümülatif dağılım', content: <CumulativeChart values={distribution.values}/> })
      }
    } else if (total) {
      const stats = prepared ?? columnStatistics(dataset, index)
      if (stats.type === 'category') {
        const { items } = stats
        pages.push({ title: 'Kategori oranları', content: <Ranking bars={items} total={total}/> })
        const shares = groupCategories(items)
        if (shares.groups.length > 1 && shares.groups.length <= 100) {
          pages.push({ title: 'Halka grafik', content: <Shares {...shares} total={total} ring/> },
            { title: '%100 yığılmış çubuk', content: <Shares {...shares} total={total} ring={false}/> })
        }
      } else if (stats.type === 'date') {
        const { days, months, weekdays } = stats.dates
        const bins = timelineBins(days, false)
        const [from, to] = bins[0].label.split(' – ')
        const step = to ? 1 + (Date.parse(to) - Date.parse(from)) / 86400000 : 1
        bars(step > 1 ? step + ' günlük aralıklara göre kayıtlar' : 'Günlere göre kayıtlar', bins, true, true)
        if (days.length > 1) bars('Haftanın günleri', weekdays)
        if (months.length > 1) bars('Aylara göre kayıtlar', timelineBins(months, true), true, true)
      } else if (stats.type === 'id') {
        pages.push({ title: 'Kimlik özeti', content: <dl className="identity-stats">
          <div><dt>Benzersiz</dt><dd>{formatNumber(column.unique)}</dd></div>
          <div><dt>Fazladan tekrar</dt><dd>{formatNumber(total - column.unique)}</dd></div>
          <div><dt>Benzersizlik</dt><dd>{formatPercent(column.unique, total)}</dd></div>
        </dl> })
        if (column.unique < total) pages.push({ title: 'Tekrarlanan kimlikler',
          content: <Ranking bars={stats.repeated} total={total}/> })
      } else if (stats.type === 'text') {
        bars('Karakter sayısı', stats.characterBars)
        bars('Kelime sayısı', stats.wordBars)
      }
    }
    return pages
  }, [dataset, index, distribution, column, detailed, prepared])
  return <div className="distribution-viewport">
    {slides.length ? <Carousel key={JSON.stringify([dataset.id, index, column.kind])} slides={slides}/>
      : <p className="chart-empty">Bu sütunda grafik oluşturacak dolu değer yok.</p>}
  </div>
}

const shortDay = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('tr-TR', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const fullDay = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'full', timeZone: 'UTC' })
const fullMonth = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function timelineTick(label: string, last: boolean) {
  const [first, end] = label.split(' – ')
  const value = last && end ? end : first
  return value.length === 7 ? shortMonth.format(new Date(value + '-01')) : shortDay.format(new Date(value))
}

function calendarLabel(label: string) {
  return label.split(' – ').map(value => {
    const monthly = value.length === 7
    return (monthly ? fullMonth : fullDay).format(new Date(monthly ? value + '-01' : value))
  }).join(' – ')
}

function positionTip(element: HTMLDivElement, point: { x: number; y: number } | null, fraction: number) {
  const plot = element.parentElement!.getBoundingClientRect()
  const { width, height } = element.getBoundingClientRect()
  const x = point ? point.x - plot.left : plot.width * fraction
  const y = point ? point.y - plot.top : plot.height * .35
  const right = x + 16 + width <= plot.width
  const left = right ? x + 16 : x - width - 16
  const top = !right && left < 0 ? (y > plot.height / 2 ? y - height - 12 : y + 12) : y - height / 2
  const boundedX = Math.max(0, Math.min(left, plot.width - width))
  const boundedY = Math.max(0, Math.min(top, plot.height - height))
  element.style.transform = `translate3d(${boundedX}px, ${boundedY}px, 0)`
}

function NumericChart({ name, total, bars, discrete, timeline, title }: {
  name: string
  total: number
  bars: ChartBar[]
  discrete: boolean
  timeline: boolean
  title: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const active = hover ?? focus
  const lastActive = useRef(0)
  const tip = useRef<HTMLDivElement>(null)
  const point = useRef<{ x: number; y: number } | null>(null)
  const frame = useRef(0)
  const fraction = ((active ?? 0) + .5) / bars.length
  useLayoutEffect(() => {
    if (active !== null) lastActive.current = active
    if (active !== null && tip.current) positionTip(tip.current, hover === null ? null : point.current, fraction)
    return () => cancelAnimationFrame(frame.current)
  }, [active, hover, fraction, bars])
  const wide = !discrete && bars.some(bar => bar.label.length > 9)
  const ticks = countAxis(bars.reduce((maximum, bar) => Math.max(maximum, bar.count), 1))
  const ceiling = ticks[0]
  const detail = bars[active ?? lastActive.current]
  const prefix = timeline ? 'Tarih' : discrete ? 'Değer' : 'Aralık'

  return (
    <figure className="distribution-chart">
      <figcaption className="axis-title">Kayıt sayısı</figcaption>
      <div className="distribution-layout">
        <div className="distribution-axis" aria-hidden="true">
          {ticks.map((tick) => <span key={tick}>{formatNumber(tick)}</span>)}
        </div>
        <div className="distribution-plot">
          <div className="distribution-lines" aria-hidden="true">
            {ticks.map((tick) => <i key={tick} />)}
          </div>
          <ul
            className="distribution-bars"
            onPointerMove={event => {
              if (event.pointerType === 'touch' || event.buttons || hover === null) return
              point.current = { x: event.clientX, y: event.clientY }
              cancelAnimationFrame(frame.current)
              frame.current = requestAnimationFrame(() => {
                if (tip.current) positionTip(tip.current, point.current, fraction)
              })
            }}
            onPointerLeave={() => { point.current = null; setHover(null); setFocus(null) }}
            aria-label={`${name} değer dağılımı`}
            style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
          >
            {bars.map(({ label, count }, index) => (
              <li key={index}>
                <div className="bar-cell" role="img" tabIndex={0}
                  onMouseDown={event => event.preventDefault()}
                  aria-label={`${prefix} ${label}, ${formatNumber(count)} kayıt, ${formatPercent(count, total)}`}
                  data-active={active === index}
                  onPointerEnter={event => {
                    if (event.pointerType === 'touch' || event.buttons) return
                    point.current = { x: event.clientX, y: event.clientY }
                    setHover(index)
                  }}
                  onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setFocus(index) }}
                  onBlur={() => setFocus(null)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') { setFocus(null); setHover(null) }
                  }}
                >
                  <span aria-hidden="true" style={{ height: `${100 * count / ceiling}%` }} />
                </div>
              </li>
            ))}
          </ul>
          {detail ? (
            <div ref={tip} className="distribution-tooltip" data-visible={active !== null} aria-hidden="true">
              <strong>{timeline ? calendarLabel(detail.label) : detail.label}</strong>
              {' · '}{formatNumber(detail.count)} kayıt <span>({formatPercent(detail.count, total)})</span>
            </div>
          ) : null}
        </div>
        <div className="distribution-xlabels" data-timeline={timeline} data-wide={wide} aria-hidden="true" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}>
          {bars.map(({ label }, index) => {
            const shortLabel = index === 0 || index === bars.length - 1 || index === Math.floor(bars.length / 2)
            const show = timeline || wide ? shortLabel : (discrete && label.length < 9) || shortLabel || index % Math.ceil(bars.length / 4) === 0
            const mobileLabel = shortLabel || (!timeline && discrete && bars.length < 7)
            return <span key={index} className={mobileLabel ? 'mobile-label' : undefined}>{show ? (timeline ? timelineTick(label, index === bars.length - 1) : label) : ''}</span>
          })}
        </div>
      </div>
      <p className="x-axis-title">{title === 'Histogram' ? 'Değer aralığı' : timeline ? 'Tarih' : ['Karakter sayısı', 'Kelime sayısı', 'Haftanın günleri'].includes(title) ? title : name}</p>
    </figure>
  )
}

export function ColumnBoxPlot({ column, distribution, compact = false }: {
  compact?: boolean
  column: Dataset['columns'][number]
  distribution: NonNullable<Distribution>
}) {
  const [inspecting, setInspecting] = useState(false)
  const numeric = column.numeric
  if (!numeric) return null
  const box = distribution.boxPlot
  const { min, max, q1, median, q3 } = numeric
  const scale = Math.max(Math.abs(min), Math.abs(max)) || 1
  const spread = max / scale - min / scale
  const position = (value: number) => spread ? 100 * (value / scale - min / scale) / spread : 50
  const summary = [
    ['En düşük', min], ['Alt çeyrek (%25)', q1], ['Medyan', median], ['Üst çeyrek (%75)', q3], ['En yüksek', max],
  ] as const
  return (
    <section className={compact ? "box-summary compact" : "panel box-summary"} aria-label="Çeyrekler ve aykırı değerler">
      <div className="box-heading"><h3>Çeyrekler ve aykırı değerler</h3>
        {box ? <span className={box.outlierCount ? 'outlier-count flagged' : 'outlier-count'}><span>{formatNumber(box.outlierCount)} aykırı değer adayı</span>{!compact && ' · ' + formatPercent(box.outlierCount, column.present)}</span> : null}
      </div>
      {box ? (
        <figure>
          <div className="box-plot" aria-hidden="true">
            <div className="box-track">
              <span className="box-whisker" style={{ left: `${position(box.lowerWhisker)}%`, width: `${position(box.upperWhisker) - position(box.lowerWhisker)}%` }} />
              <span className="box-middle" style={{ left: `${position(q1)}%`, width: `${position(q3) - position(q1)}%` }} />
              <span className="box-median" style={{ left: `${position(median)}%` }} />
              {box.outlierSample.map((value) => <span key={value} className="box-outlier" style={{ left: `${position(value)}%` }} />)}
            </div>
          </div>
          <figcaption className="box-legend">
            <span><i className="legend-middle" aria-hidden="true" />Ortadaki %50</span>
            <span><i className="legend-median" aria-hidden="true" />Medyan</span>
            {box.outlierCount ? <span><i className="legend-outlier" aria-hidden="true" />Aykırı değer adayı</span> : null}
          </figcaption>
        </figure>
      ) : <p className="box-help">Aday işaretlemek için en az dört değer ve birbirinden farklı çeyrek sınırları gerekir.</p>}
      <dl className="box-values">
        {summary.map(([name, value]) => <div key={name}><dt>{name}{!compact && <StatisticHint label={name} />}</dt><dd>{formatNumber(value)}</dd></div>)}
      </dl>
      {box && !compact ? (
        <div className="box-footer">
          <div className="box-help">
            <span>Aday sınırları <StatisticHint label="Aday sınırları" /> <strong>{formatNumber(box.lowerFence)} ile {formatNumber(box.upperFence)}</strong></span>
            {box.sampleTruncated && <span>Grafikte yalnızca en düşük ve en yüksek aday işaretlendi.</span>}
          </div>
          {!!box.candidates?.length && <button className="secondary-button" type="button" aria-haspopup="dialog"
            onClick={() => setInspecting(true)}>Aykırı değerleri incele <ChevronRight size={15} /></button>}
          {inspecting && box.candidates && <OutlierDialog name={column.name} total={column.present} box={box}
            rows={box.candidates} onDismiss={() => setInspecting(false)} />}
        </div>
      ) : null}
    </section>
  )
}
