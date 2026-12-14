import { usePreviewMotion } from './usePreviewMotion'
import { useDeferredValue, useMemo, useState } from 'react'
import { DateField } from './DateField'
import { dateKey } from '../../data/columnTypes'
import { Plus, X } from 'lucide-react'
import { columnKindLabel, formatNumber } from '../../data/format'
import { getMatches, newRule, operatorLabel, operators, validate, type Filters, type Rule } from '../../data/filters'
import type { Dataset } from '../../data/types'
import { Dialog } from '../Dialog'
import { SelectBox } from '../SelectBox'

import { useWarnings } from '../Warnings'

function Condition({ dataset, rule, change }: { dataset: Dataset; rule: Rule; change: (rule: Rule) => void }) {
  const { column, operator, value, end, values } = rule
  const kind = dataset.columns[column].kind
  const multiple = operator === 'oneOf' || operator === 'noneOf'
  const list = multiple || (kind !== 'number' && kind !== 'date' && ['equal', 'different'].includes(operator))
  const choices = useMemo(() => {
    if (!list) return []
    const distinct = new Set<string>()
    for (const row of dataset.rows) {
      const item = row[column].trim()
      if (item) distinct.add(item)
    }
    const order = new Intl.Collator('tr', { numeric: true })
    return [...distinct].sort(order.compare).map(item => ({ value: item, label: item }))
  }, [column, dataset, list])
  const initialDate = useMemo(() => {
    if (kind === 'date') {
      for (const row of dataset.rows) {
        const date = dateKey(row[column].trim())
        if (date) return date
      }
    }
    return ''
  }, [dataset, column, kind])
  const range = operator === 'between'
  function input(last: boolean) {
    const label = kind === 'date'
      ? range ? last ? 'Bitiş tarihi' : 'Başlangıç tarihi' : 'Tarih'
      : range ? last ? 'Üst sınır' : 'Alt sınır' : 'Değer'
    const update = (next: string) => change({ ...rule, [last ? 'end' : 'value']: next })
    return <div className="condition-value">
      {range && <span>{label}</span>}
      {kind === 'date' ? <DateField label={label} value={last ? end : value}
        minimum={last ? dateKey(value) || undefined : undefined}
        maximum={range && !last ? dateKey(end) || undefined : undefined}
        initial={last && value ? value : initialDate} onChange={update} /> :
        <input aria-label={label} type="text" inputMode={kind === 'number' ? 'decimal' : undefined}
          placeholder={kind === 'number' ? 'Sayı gir' : 'Metin gir'} value={last ? end : value}
          onChange={e => update(e.target.value)} />}
    </div>
  }
  return <>
    <div className="condition-grid" data-range={range}>
      <SelectBox label="Filtre sütunu" value={column} searchPlaceholder="Sütun ara…"
        options={dataset.columns.map((c, i) => ({ value: i, label: c.name, detail: columnKindLabel(c) }))}
        onChange={i => change(newRule(dataset, i))} />
      <SelectBox label="Koşul" searchable={false} value={operator}
        options={operators(kind).map(op => ({ value: op, label: operatorLabel(kind, op) }))}
        onChange={op => change({ ...newRule(dataset, column), operator: op })} />
      {operator !== 'missing' && operator !== 'present' && (list ?
        <SelectBox label="Filtre değeri" value={multiple ? '' : value} searchPlaceholder="Değer ara…"
          placeholder={multiple ? 'Değer ekle' : 'Değer seç'}
          options={multiple ? choices.filter(item => !values.includes(item.value)) : choices}
          onChange={item => change(multiple ? { ...rule, values: [...values, item] } : { ...rule, value: item })} />
        : <div key={operator} className="condition-inputs">{input(false)}{operator === 'between' && input(true)}</div>)}
    </div>
    {multiple && <div className="chosen-values">{values.map(item =>
      <button key={item} type="button" className="filter-pill" onClick={() => change({ ...rule, values: values.filter(v => v !== item) })}>
        {item}<X size={14} />
      </button>)}</div>}
  </>
}

interface Props {
  dataset: Dataset
  initial: Filters | null
  onApply: (filter: Filters | null) => void
  onDismiss: () => void
}

export function FilterDialog({ dataset, initial, onApply, onDismiss }: Props) {
  const [draft, setDraft] = useState<Filters>(() => initial ?? { mode: 'all', rules: [newRule(dataset)] })
  const motion = usePreviewMotion()
  const [ids, setIds] = useState(() => draft.rules.map((_, i) => i))
  const warnings = useWarnings()
  const errors = draft.rules.map(rule => validate(dataset, rule))
  const deferred = useDeferredValue(draft)
  const count = useMemo(() => deferred.rules.some(rule => validate(dataset, rule)) ? null :
    getMatches(dataset, deferred)?.length ?? dataset.rows.length, [deferred, dataset])
  function update(rules: Rule[], removed?: number) {
    warnings.clear()
    motion.capture()
    if (!rules.length) setIds([])
    else if (removed !== undefined) setIds(ids.filter((_, i) => i !== removed))
    else if (rules.length > ids.length) setIds([...ids, (ids.at(-1) ?? -1) + 1])
    setDraft({ ...draft, rules })
  }
  return <Dialog title="Önizleme filtresi" description="Koşullar yalnızca tablodaki kayıtları etkiler."
    className="filter-dialog" onDismiss={onDismiss}>
    <form className="dialog-body" onSubmit={e => {
      e.preventDefault()
      const invalid = errors.findIndex(Boolean)
      if (invalid < 0) onApply(draft.rules.length ? draft : null)
      else {
        warnings.warn((invalid + 1) + '. koşul · ' + errors[invalid])
        e.currentTarget.querySelectorAll('.condition')[invalid]?.scrollIntoView({ block: 'nearest' })
      }
    }}>
      <div className="filter-mode">
        <div className="mode-control"><strong>Eşleşme</strong>
          <SelectBox<'all' | 'any'> label="Eşleşme" value={draft.mode} searchable={false}
            options={[{ value: 'all', label: 'Tümü' }, { value: 'any', label: 'Herhangi biri' }]}
            onChange={mode => setDraft({ ...draft, mode })} />
        </div>
        <span role="status">{draft !== deferred || count == null ? null : count === 0 ? 'Eşleşen kayıt yok' : formatNumber(count) + ' kayıt eşleşiyor'}</span>
      </div>
      <div className="condition-list" ref={motion.ref}>
        {draft.rules.map((rule, i) => <div className="condition" key={ids[i]}>
          <div className="condition-heading">
            <strong>{i + 1}. koşul</strong>
            <button type="button" className="icon-button" aria-label={(i + 1) + '. koşulu kaldır'}
              onClick={() => update(draft.rules.filter((_, index) => index !== i), i)}><X size={15} /></button>
          </div>
          <Condition dataset={dataset} rule={rule} change={next => update(draft.rules.map((r, index) => index === i ? next : r))} />
        </div>)}
        <button type="button" className="plain-button" onClick={event => {
          const button = event.currentTarget
          update([...draft.rules, newRule(dataset)])
          requestAnimationFrame(() => button.scrollIntoView({ block: 'nearest' }))
        }}>
          <Plus size={16} /> Filtre ekle
        </button>
      </div>
      <div className="dialog-actions">
        <button type="button" className="plain-button" onClick={() => update([])}>Filtreleri temizle</button>
        <button type="button" className="secondary-button" onClick={onDismiss}>Vazgeç</button>
        <button className="primary-button" type="submit">Filtreyi uygula</button>
      </div>
    </form>
    {warnings.stack}
  </Dialog>
}
