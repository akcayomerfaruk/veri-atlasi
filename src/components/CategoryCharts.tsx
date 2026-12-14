import { SearchField } from './SearchField'
import { ChevronDown } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { foldSearch, formatNumber, formatPercent } from '../data/format'
import type { ChartBar } from '../data/types'

interface Props { bars: ChartBar[]; total: number }
const palette = ['#28664f', '#78ad96', '#7898bc', '#d8ae69', '#a18dbb', '#d78772', '#57999c', '#b8c3be']

export function Ranking({ bars, total, embedded = false }: Props & { embedded?: boolean }) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(80)
  const filtered = useMemo(() => {
    const needle = foldSearch(query)
    return needle ? bars.filter(bar => foldSearch(bar.label).includes(needle)) : bars
  }, [bars, query])
  return <div className="ranking">
    {bars.length > 8 && <SearchField type="search" aria-label={embedded ? 'Diğer kategorilerde ara' : 'Değer ara'}
        placeholder={embedded ? 'Diğer kategorilerde ara…' : 'Değer ara…'} value={query}
      onValueChange={value => { setQuery(value); setLimit(80) }} />}
    <ul className="category-chart enriched-category" tabIndex={embedded ? undefined : 0} aria-label="Değer sıklıkları">
      {filtered.slice(0, limit).map(({ label, count }) => <li key={label}>
        <span>{label}</span>
        <div aria-hidden="true"><i style={{ width: 100 * count / total + '%' }} /></div>
        <strong>{formatNumber(count)} <small>{formatPercent(count, total)}</small></strong>
      </li>)}
      {!filtered.length && <li>Sonuç yok</li>}
      {filtered.length > limit && <li><button type="button" className="plain-button" onClick={() => setLimit(limit + 80)}>Daha fazla</button></li>}
    </ul>
  </div>
}

export function Shares({ groups, rest, total, ring }: { groups: ChartBar[]; rest: ChartBar[]; total: number; ring: boolean }) {
  const color = (i: number) => rest.length && i === groups.length - 1 ? '#b8c3be'
    : palette[i] ?? 'hsl(' + (i * 137.508 % 360) + ' 37% 53%)'
  const [active, setActive] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const disclosure = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const button = disclosure.current
    const legend = button?.parentElement
    if (!expanded || !button || !legend) return
    // Reveal the list without scrolling the carousel or the page.
    const inset = parseFloat(getComputedStyle(button).scrollMarginTop)
    const top = button.getBoundingClientRect().top - legend.getBoundingClientRect().top - inset
    legend.scrollBy({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, [expanded])
  const selected = active === null ? null : groups[active]
  let start = 0
  return <div className={ring ? 'shares ring' : 'shares stacked'} onPointerLeave={() => setActive(null)}>
    {ring ? <div className="donut">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {groups.map(({ count }, i) => {
          const length = count / total * 100
          const offset = -start
          start += length
          return <circle key={i} cx="60" cy="60" r="45" pathLength="100" fill="none" transform="rotate(-90 60 60)"
            stroke={color(i)} strokeWidth={i === active ? 21 : 17} strokeDasharray={length + ' 100'} strokeDashoffset={offset}
            opacity={selected && active !== i ? .55 : 1} onPointerEnter={() => setActive(i)} />
        })}
      </svg>
      <div><strong>{selected ? formatPercent(selected.count, total) : formatNumber(total)}</strong>
        <span>{selected?.label ?? 'Dolu kayıt'}</span></div>
    </div> : <div className="segments" aria-hidden="true">
      {groups.map(({ count }, i) => <span key={i} onPointerEnter={() => setActive(i)}
        style={{ width: 100 * count / total + '%', background: color(i), opacity: selected && i !== active ? .5 : 1 }} />)}
    </div>}
    <div className="share-legend">
      {groups.map(({ label, count }, i) => {
        const more = rest.length > 0 && i === groups.length - 1
        return <button type="button" key={i} data-highlight={active === i}
          onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
          ref={more ? disclosure : undefined}
          aria-expanded={more ? expanded : undefined}
          onClick={() => { setActive(i); if (more) setExpanded(!expanded) }}>
          <i style={{ background: color(i) }}/><span>{label}
            {more && <ChevronDown size={16} aria-hidden="true" />}
          </span>
          <small>{formatNumber(count)}</small><strong>{formatPercent(count, total)}</strong>
        </button>
      })}
      {expanded && <Ranking embedded bars={rest} total={total}/>}
    </div>
  </div>
}
