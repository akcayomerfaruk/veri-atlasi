import { useState, useCallback, useRef, useLayoutEffect } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { dateKey } from '../../data/columnTypes'
import { SelectBox } from '../SelectBox'
import './dateField.css'

const months = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const pad = (n: number) => String(n).padStart(2, '0')
const display = (iso: string) => iso.split('-').reverse().join('.')

interface Props {
  label: string
  value: string
  initial: string
  minimum?: string
  maximum?: string
  onChange: (value: string) => void
}

function Calendar({ label, value, initial, minimum, maximum, onChange, close }: Props & { close: (restore?: boolean) => void }) {
  const now = new Date()
  const today = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-')
  const selected = dateKey(value)
  const base = selected || dateKey(initial) || today
  const [year, setYear] = useState(base.slice(0, 4))
  const [month, setMonth] = useState(Number(base.slice(5, 7)) - 1)
  const valid = /^\d{4}$/.test(year) && +year > 0
  const prefix = year + '-' + pad(month + 1) + '-'
  const start = new Date(prefix + '01T00:00:00Z')
  const offset = (start.getUTCDay() + 6) % 7
  const days = valid ? new Date(start.setUTCMonth(month + 1, 0)).getUTCDate() : 0

  function move(delta: number) {
    const next = month + delta
    setYear(String(+year + Math.floor(next / 12)).padStart(4, '0'))
    setMonth((next + 12) % 12)
  }
  function choose(iso: string) {
    onChange(display(iso))
    close()
  }

  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const popup = panel.current!
    const anchor = popup.parentElement!
    const view = window.visualViewport
    function position() {
      const rect = anchor.getBoundingClientRect()
      const top = view?.offsetTop ?? 0
      const left = view?.offsetLeft ?? 0
      const right = left + (view?.width ?? document.documentElement.clientWidth)
      const below = top + (view?.height ?? window.innerHeight) - rect.bottom - 16
      const above = rect.top - top - 16
      const up = below < 346 && above > below
      popup.style.left = Math.max(left + 10, Math.min(rect.left, right - popup.offsetWidth - 10)) + 'px'
      popup.style.maxHeight = Math.max(0, up ? above : below) + 'px'
      popup.style.top = up ? 'auto' : rect.bottom + 6 + 'px'
      popup.style.bottom = up ? window.innerHeight - rect.top + 6 + 'px' : 'auto'
      popup.dataset.side = up ? 'top' : 'bottom'
    }
    function outside(event: Event) {
      if (event.target instanceof Node && !anchor.contains(event.target)) close(false)
    }
    popup.showPopover?.()
    position()
    popup.querySelector<HTMLElement>('button[aria-pressed=true],button[aria-current]:enabled')?.focus({ preventScroll: true })
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    view?.addEventListener('resize', position)
    view?.addEventListener('scroll', position)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      if (popup.isConnected) popup.hidePopover?.()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      view?.removeEventListener('resize', position)
      view?.removeEventListener('scroll', position)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [close])
  const unavailable = (iso: string) => Boolean((minimum && iso < minimum) || (maximum && iso > maximum))
  return <div ref={panel} popover="manual" role="dialog" aria-label={label + ' takvimi'} className="calendar-popup">
      <div className="calendar-navigation">
        <button type="button" className="icon-button" aria-label="Önceki ay"
          disabled={!valid || (+year === 1 && month === 0)} onClick={() => move(-1)}><ChevronLeft size={16} /></button>
        <SelectBox label="Ay" value={month} onChange={setMonth} searchable={false}
          options={months.map((name, index) => ({ label: name, value: index }))} />
        <input aria-label="Yıl" inputMode="numeric" maxLength={4} value={year} onFocus={e => e.target.select()}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }}
          onChange={e => setYear(e.target.value.replace(/\D/g, ''))} />
        <button type="button" className="icon-button" aria-label="Sonraki ay"
          disabled={!valid || (+year === 9999 && month === 11)} onClick={() => move(1)}><ChevronRight size={16} /></button>
      </div>
      {valid ? <div className="calendar-grid">
        {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(day => <small key={day}>{day}</small>)}
        {Array.from({ length: days }, (_, i) => {
          const iso = prefix + pad(i + 1)
          return <button key={iso} type="button" aria-label={display(iso)} aria-pressed={selected === iso}
            disabled={unavailable(iso)} data-bound={iso === minimum || iso === maximum}
            aria-current={today === iso ? 'date' : undefined} style={i ? undefined : { gridColumnStart: offset + 1 }}
            onClick={() => choose(iso)}>{i + 1}</button>
        })}
      </div> : <p role="status">Dört basamaklı bir yıl gir.</p>}
      <div className="calendar-actions">
        <button type="button" className="plain-button" onClick={() => choose('')}>Temizle</button>
        <button type="button" className="secondary-button" disabled={unavailable(today)} onClick={() => choose(today)}>Bugün</button>
      </div>
    </div>

}

export function DateField(props: Props) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback((restore = true) => {
    setOpen(false)
    if (restore) trigger.current?.focus({ preventScroll: true })
  }, [])
  return <div className="date-field" onKeyDown={event => {
    if (open && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    }
  }}>
    <input aria-label={props.label} value={props.value} placeholder="gg.aa.yyyy" maxLength={10}
      onChange={e => props.onChange(e.target.value)} onBlur={() => {
        const iso = dateKey(props.value.trim())
        if (iso) props.onChange(display(iso))
      }} />
    <button type="button" ref={trigger} aria-expanded={open} aria-haspopup="dialog" aria-label={props.label + ' için takvimi aç'}
      onClick={() => setOpen(!open)}><CalendarDays size={16} /></button>
    {open && <Calendar {...props} close={close} />}
  </div>
}
