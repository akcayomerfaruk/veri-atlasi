import { useState } from 'react'
import { columnKindLabel } from '../../data/format'
import type { Dataset } from '../../data/types'
import { useColumnFilter } from '../useColumnFilter'
import { Dialog } from '../Dialog'
import { SearchField } from '../SearchField'
import { SelectBox } from '../SelectBox'

interface Props {
  dataset: Dataset
  visible: number[]
  onApply: (selected: Set<number>) => void
  onDismiss: () => void
}

export function ColumnVisibilityDialog({ dataset, visible, onApply, onDismiss }: Props) {
  const [draft, setDraft] = useState(() => new Set(visible))
  const { query, setQuery, kind, setKind, options, matches } = useColumnFilter(dataset)
  function toggle(indices: number[], checked: boolean) {
    const next = new Set(draft)
    for (const i of indices) {
      if (checked) next.add(i)
      else next.delete(i)
    }
    setDraft(next)
  }
  const narrowed = matches.length < dataset.columns.length
  return <Dialog title="Görünen sütunlar" description={draft.size + ' / ' + dataset.columns.length + ' sütun seçili'}
    className="columns-dialog" onDismiss={onDismiss}>
    <div className="dialog-body">
      <div className="preview-tools">
        <SearchField aria-label="Sütun adına göre ara" placeholder="Sütun ara…" value={query} onValueChange={setQuery} />
        <SelectBox label="Sütun türü" value={kind} searchable={false} onChange={setKind}
          options={options} />
      </div>
      <div className="bulk-columns">
        <button className="plain-button" disabled={!matches.length} onClick={() => toggle(matches.map(m => m.index), true)}>
          {narrowed ? 'Eşleşenleri seç' : 'Tümünü seç'}
        </button>
        <button className="plain-button" disabled={!matches.length} onClick={() => toggle(matches.map(m => m.index), false)}>
          {narrowed ? 'Eşleşenleri kaldır' : 'Seçimi temizle'}
        </button>
      </div>
      <div className="visible-column-list">
        {matches.map(({ item, index }) => <label key={index}>
          <input type="checkbox" checked={draft.has(index)} onChange={e => toggle([index], e.target.checked)} />
          <span>{item.name}</span><small>{columnKindLabel(item)}</small>
        </label>)}
        {!matches.length && <p className="picker-empty" role="status">Eşleşen sütun yok.</p>}
      </div>
      <div className="dialog-actions">
        {!draft.size && <small role="status">En az bir sütun seç.</small>}
        <button className="secondary-button" onClick={onDismiss}>Vazgeç</button>
        <button className="primary-button" disabled={!draft.size} onClick={() => onApply(draft)}>Uygula</button>
      </div>
    </div>
  </Dialog>
}
