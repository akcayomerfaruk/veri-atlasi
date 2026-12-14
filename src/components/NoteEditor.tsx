import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import type { NoteResult } from '../data/workspace'
import { useWarnings } from './Warnings'
import { columnKindLabel } from '../data/format'
import type { Dataset, DatasetNote } from '../data/types'
import { SelectBox } from './SelectBox'
import { Dialog } from './Dialog'
import { ConfirmationDialog } from './ConfirmationDialog'

const generalScope = -1

export function NoteEditor({ dataset, note, onSave, onDelete, onDismiss }: {
  dataset: Dataset
  note: DatasetNote
  onSave: (note: DatasetNote, original?: DatasetNote) => Promise<NoteResult>
  onDelete?: (original: DatasetNote) => Promise<NoteResult>
  onDismiss: () => void
}) {
  const [title, setTitle] = useState(note.title)
  const [text, setText] = useState(note.text)
  const [scope, setScope] = useState(note.columnIndex ?? generalScope)
  const [discarding, setDiscarding] = useState(false)
  const [deletion, setDeletion] = useState<{ error: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const warnings = useWarnings()
  const [conflict, setConflict] = useState<{ current: DatasetNote; deleting: boolean } | null>(null)
  const changed = text !== note.text || title.trim() !== note.title.trim() || scope !== (note.columnIndex ?? generalScope)
  const options = [
    { value: generalScope, label: 'Veri seti geneli' },
    ...dataset.columns.map((column, index) => ({ value: index, label: column.name, detail: columnKindLabel(column) })),
  ]

  function dismiss() {
    if (changed) setDiscarding(true)
    else onDismiss()
  }

  function shortcut(event: React.KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing) return
    if (event.target instanceof HTMLElement && !event.target.matches('#note-title, #note-text')) return
    event.preventDefault()
    if (!event.repeat) event.currentTarget.requestSubmit()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || (onDelete && !changed)) return
    if (!text.trim()) return warnings.warn('Kaydetmek için bir not yaz.')
    void commit(false, onDelete ? note : undefined)
  }

  async function commit(deleting: boolean, original?: DatasetNote) {
    setSaving(true)
    setError('')
    const result = deleting && onDelete && original
      ? await onDelete(original)
      : await onSave({ ...note, title: title.trim(), text,
          columnIndex: scope === generalScope ? null : scope, updatedAt: Date.now() }, original)
    if (result === true) return onDismiss()
    setSaving(false)
    if (result) {
      setDeletion(null)
      setConflict({ current: result.current, deleting })
      return
    }
    setConflict(null)
    if (deleting) setDeletion({ error: 'Not silinemedi. Yeniden dene.' })
    else setError('Not kaydedilemedi. Yeniden dene.')
  }

  return (
    <>
      <Dialog title={onDelete ? 'Notu düzenle' : 'Yeni not'} description={dataset.name}
        className="note-dialog" busy={saving} unsavedChanges={changed} onDismiss={dismiss}>
        <form className="dialog-body note-form" onSubmit={submit} onKeyDown={shortcut}>
          <label className="dialog-label" htmlFor="note-title">Başlık</label>
          <input id="note-title" name="title" autoComplete="off" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} disabled={saving} />
          <div className="note-scope">
            <span className="dialog-label">Not kapsamı</span>
            <SelectBox label="Not kapsamı" value={scope} options={options} searchPlaceholder="Sütun ara…" onChange={setScope} />
          </div>
          <label className="dialog-label" htmlFor="note-text">Not</label>
          <textarea id="note-text" data-initial-focus name="note" rows={5} autoComplete="off" value={text} onChange={event => { setText(event.target.value); warnings.clear() }} disabled={saving} />
          {error ? <p className="dialog-error" role="alert">{error}</p> : null}
          <div className="dialog-actions">
            {onDelete ? <button type="button" className="plain-button note-delete" disabled={saving} onClick={() => setDeletion({ error: '' })}><Trash2 size={15} aria-hidden="true" /> Notu sil</button> : null}
            <button type="button" className="secondary-button" disabled={saving} onClick={dismiss}>Vazgeç</button>
            <button type="submit" aria-keyshortcuts="Control+Enter Meta+Enter" className="primary-button" disabled={saving || (!!onDelete && !changed)}>{saving ? 'Kaydediliyor…' : 'Notu kaydet'}</button>
          </div>
        </form>
        {warnings.stack}
      </Dialog>
      {conflict && (
        <ConfirmationDialog title="Bu not başka bir sekmede değiştirildi" busy={saving}
          cancelLabel="Düzenlemeye dön" confirmLabel={conflict.deleting ? 'Güncel notu sil' : 'Üzerine yaz'}
          pendingLabel={conflict.deleting ? 'Siliniyor…' : 'Kaydediliyor…'}
          onDismiss={() => setConflict(null)} onConfirm={() => { void commit(conflict.deleting, conflict.current) }}
          details={<details className="note-conflict">
            <summary>Güncel notu aç</summary>
            <strong>{conflict.current.title || 'Başlıksız not'}</strong>
            <small>{dataset.columns[conflict.current.columnIndex ?? -1]?.name ?? 'Veri seti geneli'}</small>
            <p>{conflict.current.text}</p>
          </details>}>
          {conflict.deleting ? 'Silmek üzere olduğun notun içeriği değişti.' : 'Üzerine yazarsan son kaydedilen içeriğin yerini bu taslak alacak.'}
        </ConfirmationDialog>
      )}
      {discarding ? (
        <ConfirmationDialog title="Değişiklikler atılsın mı?" confirmLabel="Değişiklikleri at"
          onConfirm={onDismiss} onDismiss={() => setDiscarding(false)}>
          Bu notta kaydetmediğin değişiklikler var.
        </ConfirmationDialog>
      ) : null}
      {deletion ? (
        <ConfirmationDialog title="Not silinsin mi?" confirmLabel="Notu sil" pendingLabel="Siliniyor…" busy={saving} error={deletion.error}
          onConfirm={() => { void commit(true, note) }} onDismiss={() => setDeletion(null)}>
          Bu not tarayıcıdan silinecek.
        </ConfirmationDialog>
      ) : null}
    </>
  )
}
