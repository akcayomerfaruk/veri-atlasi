import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, ChevronRight, Database, NotebookPen, Plus, SearchX } from 'lucide-react'
import { foldSearch, formatNumber } from '../data/format'
import type { Dataset, DatasetNote } from '../data/types'
import { columnIcons } from './columnIcons'
import { SearchField } from './SearchField'
import { SelectBox } from './SelectBox'
import './notes.css'

const noteDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' })
const titles = new Intl.Collator('tr', { sensitivity: 'base', numeric: true })
const orders = [
  { value: 'recent', label: 'Son güncellenen' },
  { value: 'oldest', label: 'İlk güncellenen' },
  { value: 'az', label: 'Başlık A–Z' },
  { value: 'za', label: 'Başlık Z–A' },
]

function describeNotes(dataset: Dataset, notes: DatasetNote[], initialColumn: number | null) {
  const counts = new Map<number, number>()
  let general = 0
  const entries = notes.map(note => {
    const index = note.columnIndex
    if (index === null) general++
    else counts.set(index, (counts.get(index) ?? 0) + 1)
    const column = index === null ? undefined : dataset.columns[index]
    const scope = index === null ? 'Veri seti geneli' : column?.name ?? 'Sütun ' + (index + 1)
    const body = note.text.trim()
    const [first] = body.split(/\r?\n/, 1)
    const title = note.title || first || 'Başlıksız not'
    const excerpt = note.title ? body : body.slice(first.length).trim()
    return { note, title, excerpt, scope, target: column ? index : null, Icon: column ? columnIcons[column.kind] : Database,
      search: foldSearch([title, note.text, scope].join('\n')) }
  })
  const scopes = [
    { value: 'all', label: 'Tüm kapsamlar' },
    { value: 'general', label: 'Veri seti geneli', detail: formatNumber(general) },
    { value: 'columns', label: 'Sütun notları', detail: formatNumber(notes.length - general) },
    ...dataset.columns.flatMap((column, index) => counts.has(index) || index === initialColumn
      ? [{ value: String(index), label: column.name, detail: formatNumber(counts.get(index) ?? 0) }] : []),
  ]
  return { entries, scopes, general }
}

type Entry = ReturnType<typeof describeNotes>['entries'][number]

interface NoteActions {
  onEdit: (note: DatasetNote) => void
  onInspect: (index: number) => void
}

function NoteCard({ entry, onEdit, onInspect }: NoteActions & { entry: Entry }) {
  const { note, title, excerpt, scope, Icon, target } = entry
  const tag = <><Icon size={14} aria-hidden="true"/><span translate="no">{scope}</span></>
  return (
    <div className="note-card">
      <button type="button" className="note-open" aria-label={[title, excerpt, scope].filter(Boolean).join(' ')} onClick={() => onEdit(note)}>
        <strong translate="no">{title}</strong>
      </button>
      {excerpt && <span className="note-excerpt" translate="no">{excerpt}</span>}
      <div className="note-links">
      {target === null ? <span className="note-tag">{tag}</span> :
        <button type="button" className="note-tag" onClick={() => onInspect(target)}
          aria-label={scope + ' sütununu incele'}>{tag}<ArrowUpRight size={14} aria-hidden="true"/></button>}
      </div>
      {note.updatedAt != null && <time dateTime={new Date(note.updatedAt).toISOString()}>{noteDate.format(note.updatedAt)}</time>}
      <ChevronRight size={17} aria-hidden="true" />
    </div>
  )
}

function NoteRows({ entries, notes, ...actions }: NoteActions & { entries: Entry[]; notes: DatasetNote[] }) {
  const list = useRef<HTMLUListElement>(null)
  const previous = useRef(new Map<string, number>())
  const lastEntries = useRef(entries)
  const [exit, setExit] = useState<{ entry: Entry; top: number } | null>(null)
  useLayoutEffect(() => {
    const rows = Array.from(list.current!.querySelectorAll<HTMLElement>('li[data-id]'))
    const positions = new Map(rows.map(row => [row.dataset.id!, row.offsetTop]))
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (entries.length < lastEntries.current.length) {
        const saved = new Set(notes.map(note => note.id))
        const removed = lastEntries.current.find(item => !saved.has(item.note.id))
        if (removed) setExit({ entry: removed, top: previous.current.get(removed.note.id) ?? 0 })
      }
      for (const row of rows) {
        const id = row.dataset.id!
        const before = previous.current.get(id)
        const delta = (before ?? positions.get(id)!) - positions.get(id)!
        if (before !== undefined && !delta) continue
        row.getAnimations().forEach(animation => animation.cancel())
        const from = before === undefined || Math.abs(delta) > window.innerHeight
          ? { opacity: 0, translate: '0 6px' } : { translate: '0 ' + delta + 'px' }
        row.animate([from, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.22,.8,.26,1)' })
      }
    }
    previous.current = positions
    lastEntries.current = entries
  }, [entries, notes])
  useLayoutEffect(() => {
    if (!exit) return
    const timer = window.setTimeout(() => setExit(null), 180)
    return () => window.clearTimeout(timer)
  }, [exit])
  return <ul className="note-list" ref={list}>
    {exit && <li inert aria-hidden="true" className="note-exit" key={'exit-' + exit.entry.note.id} style={{ top: exit.top }}>
      <NoteCard entry={exit.entry} {...actions} />
    </li>}
    {entries.map(entry => (
      <li key={entry.note.id} data-id={entry.note.id}>
        <NoteCard entry={entry} {...actions} />
      </li>
    ))}
  </ul>
}

export function DatasetNotes({ dataset, notes, onNew, initialColumn, ...actions }: NoteActions & {
  initialColumn: number | null
  dataset: Dataset
  notes: DatasetNote[]
  onNew: (scope: number | null) => void
}) {
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState(initialColumn === null ? 'all' : String(initialColumn))
  const [order, setOrder] = useState('recent')
  const { entries, scopes, general } = useMemo(() => describeNotes(dataset, notes, initialColumn), [dataset, notes, initialColumn])
  const needle = foldSearch(query)
  const selected = scopes.some(item => item.value === scope) ? scope : 'all'
  const target = /^\d+$/.test(selected) ? Number(selected) : null
  const scoped = target !== null
  const results = useMemo(() => entries.filter(({ note, search }) => {
    const index = note.columnIndex
    const matches = selected === 'all' || (selected === 'general' && index === null) ||
      (selected === 'columns' && index !== null) || selected === String(index)
    return matches && search.includes(needle)
  }).sort((a, b) => {
    if (order === 'az' || order === 'za') return titles.compare(a.title, b.title) * (order === 'az' ? 1 : -1)
    const first = a.note.updatedAt, second = b.note.updatedAt
    if (first == null || second == null) return Number(first == null) - Number(second == null)
    return order === 'recent' ? second - first : first - second
  }), [entries, selected, needle, order])

  function reset() {
    setQuery('')
    setScope('all')
  }

  return <section className="panel notes-panel" aria-labelledby="notes-title">
    <header className="panel-header">
      <div className="heading-with-icon">
        <NotebookPen size={21} className="panel-icon" aria-hidden="true" />
        <div>
          <h2 id="notes-title">İnceleme notları</h2>
          {notes.length > 0 && <p aria-live="polite">{needle || selected !== 'all'
            ? formatNumber(notes.length) + ' nottan ' + formatNumber(results.length) + ' tanesi gösteriliyor'
            : formatNumber(notes.length) + ' not · ' + formatNumber(general) + ' genel · ' + formatNumber(notes.length - general) + ' sütun notu'}</p>}
        </div>
      </div>
      <button type="button" className="primary-button" onClick={() => onNew(target)}><Plus size={17} aria-hidden="true" /> Yeni not</button>
    </header>
    {(notes.length > 0 || scoped) && <div className="notes-tools">
      <SearchField aria-label="Notlarda ara" placeholder="Başlık, içerik veya sütun ara…" value={query} onValueChange={setQuery} />
      <SelectBox label="Kapsam filtresi" options={scopes} value={selected} onChange={setScope} searchPlaceholder="Kapsam ara…" searchable={scopes.length > 7} />
      <SelectBox label="Not sıralaması" options={orders} value={order} onChange={setOrder} searchable={false} />
    </div>}
    <NoteRows entries={results} notes={notes} {...actions} />
    {!results.length &&
      <div className="notes-empty">
        {scoped && !needle && !notes.some(note => note.columnIndex === target) ? <>
          <NotebookPen aria-hidden="true" />
          <strong>Bu sütunda henüz not yok</strong>
          <p>Yeni notu doğrudan bu sütuna ekleyebilirsin.</p>
          <button className="secondary-button" onClick={reset}>Tüm notları göster</button>
        </> : notes.length ? <>
          <SearchX aria-hidden="true" />
          <strong>Eşleşen not bulunamadı</strong>
          <button className="secondary-button" onClick={reset}>Filtreleri temizle</button>
        </> : <>
          <NotebookPen aria-hidden="true" />
          <strong>Henüz not yok</strong>
          <p>Veri setiyle ilgili gözlemlerini kaydet veya bir sütuna not ekle.</p>
        </>}
      </div>}
  </section>
}
