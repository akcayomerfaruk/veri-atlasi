import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Check, SearchX } from 'lucide-react'
import { columnKindLabel, formatNumber } from '../data/format'
import type { Dataset } from '../data/types'
import { columnIcons } from './columnIcons'
import { useColumnFilter } from './useColumnFilter'
import { Tooltip } from './Tooltip'
import { SearchField } from './SearchField'
import { SelectBox } from './SelectBox'

interface Props {
  dataset: Dataset
  selected: number
  onSelect: (index: number) => void
}

export function ColumnBrowser({ dataset, selected, onSelect }: Props) {
  const { query, setQuery, kind, setKind, options, matches } = useColumnFilter(dataset)
  const list = useRef<HTMLDivElement>(null)
  const indicator = useRef<HTMLSpanElement>(null)
  const previous = useRef(selected)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const hideTip = useCallback(() => setAnchor(null), [])
  function showName(button: HTMLButtonElement) {
    const name = button.querySelector('strong')!
    if (name.scrollWidth > name.clientWidth) setAnchor(name)
  }

  useLayoutEffect(() => {
    const node = list.current!
    setAnchor(null)
    node.scrollTop = 0
  }, [query, kind])

  useLayoutEffect(() => {
    const node = list.current!
    const pill = indicator.current!
    const active = node.querySelector<HTMLElement>('button[aria-pressed=true]')
    const changed = previous.current !== selected
    previous.current = selected
    function position(animate: boolean) {
      const from = pill.offsetTop
      const visible = !pill.hidden
      pill.hidden = !active
      if (!active || !node.clientHeight) return
      const top = active.offsetTop
      pill.style.top = top + 'px'
      pill.style.height = active.offsetHeight + 'px'
      if (!animate || !visible || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const delta = from - top
      pill.getAnimations().forEach(animation => animation.cancel())
      pill.animate(Math.abs(delta) < node.clientHeight
        ? [{ transform: 'translateY(' + delta + 'px)' }, { transform: 'translateY(0)' }]
        : [{ opacity: 0 }, { opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.22,.8,.26,1)' })
    }
    position(changed)
    const observer = new ResizeObserver(() => {
      position(false)
      if (active && node.clientHeight && (active.offsetTop < node.scrollTop ||
          active.offsetTop + active.offsetHeight > node.scrollTop + node.clientHeight)) {
        node.scrollTop = active.offsetTop - (node.clientHeight - active.offsetHeight) / 2
      }
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [selected, dataset, query, kind])

  return <>
    {anchor && <Tooltip anchor={anchor} onClose={hideTip} />}
    <section className="panel column-browser" aria-labelledby="column-browser-title">
      <header>
        <h2 id="column-browser-title">Sütun listesi</h2>
        <span className="count-tag" role="status">
          {matches.length < dataset.columns.length && formatNumber(matches.length) + ' / '}{formatNumber(dataset.columns.length)}
        </span>
      </header>
      <div className="column-tools">
        <SearchField aria-label="Sütun adına göre ara" placeholder="Sütun ara…" value={query} onValueChange={setQuery} />
        <SelectBox label="Tür filtresi" searchable={false} options={options} value={kind} onChange={setKind} />
      </div>
      <div className="column-scroll soft-scroll" ref={list}>
        <span ref={indicator} className="column-indicator" aria-hidden="true" />
        <ul className="column-list">
          {matches.map(({ item, index }) => {
            const Icon = columnIcons[item.kind]
            return <li key={index}>
              <button type="button" aria-pressed={selected === index} onClick={() => { hideTip(); onSelect(index) }}
                onMouseEnter={event => showName(event.currentTarget)} onMouseLeave={hideTip}
                onFocus={event => { if (event.currentTarget.matches(':focus-visible')) showName(event.currentTarget) }} onBlur={hideTip}>
                <Icon size={17} aria-hidden="true" />
                <span translate="no"><strong>{item.name}</strong><small>{columnKindLabel(item)}</small></span>
                {selected === index && <Check size={16} aria-hidden="true" />}
              </button>
            </li>
          })}
        </ul>
        {!matches.length && <div className="column-no-results">
          <SearchX size={21} aria-hidden="true" /> Eşleşen sütun yok.
          <button className="plain-button" onClick={() => { setKind('all'); setQuery('') }}>Filtreleri temizle</button>
        </div>}
      </div>
    </section>
    <div className="column-mobile">
      <SelectBox label="İncelenen sütun" value={selected} onChange={onSelect} searchPlaceholder="Sütun ara…"
        options={dataset.columns.map((item, index) => ({ value: index, label: item.name, detail: columnKindLabel(item) }))} />
    </div>
  </>
}
