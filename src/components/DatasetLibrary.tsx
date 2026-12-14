import './workspaceDialogs.css'
import { SearchField } from './SearchField'
import { CsvUpload } from './CsvUpload'
import { SelectBox } from './SelectBox'
import { useId, useRef, useState } from 'react'
import { Check, FileSpreadsheet, Ellipsis, Trash2 } from 'lucide-react'
import { foldSearch, formatNumber } from '../data/format'
import type { Workspace } from '../data/types'
import { ConfirmationDialog } from './ConfirmationDialog'
import { Dialog } from './Dialog'

interface DatasetListProps {
  workspaces: Workspace[]
  activeId: string
  busy: boolean
  onOpen: (workspace: Workspace) => void
  onUpload: (file: File) => Promise<string | null>
  onDelete: (workspace: Workspace) => void
}

function DatasetButton({ workspace, active, busy, onOpen }: {
  workspace: Workspace
  active: boolean
  busy: boolean
  onOpen: () => void
}) {
  return (
    <button type="button" className="dataset-file-button" aria-current={active ? 'true' : undefined} disabled={busy} onClick={onOpen}>
      <span className="file-symbol"><FileSpreadsheet size={17} aria-hidden="true" /></span>
      <span className="dataset-file-label"><strong translate="no">{workspace.name}</strong><small>{formatNumber(workspace.rowCount)} satır · {formatNumber(workspace.columnCount)} sütun{workspace.isDemo ? ' · Örnek veri' : ''}</small></span>
      {active ? <Check size={17} aria-hidden="true" /> : null}
    </button>
  )
}

function DatasetActions({ workspace, busy, onDelete }: {
  workspace: Workspace
  busy: boolean
  onDelete: (workspace: Workspace) => void
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  return <>
    <button type="button" className="icon-button library-more" ref={trigger} disabled={busy}
      aria-label={workspace.name + ' işlemleri'} popoverTarget={id}>
      <Ellipsis size={18} />
    </button>
    <div id={id} className="library-menu" popover="auto"
      onBeforeToggle={event => {
        if (event.newState !== 'open' || !trigger.current) return
        const menu = event.currentTarget
        const rect = trigger.current.getBoundingClientRect()
        menu.style.left = Math.max(8, rect.right - 172) + 'px'
        menu.style.top = (rect.bottom + 64 > innerHeight ? rect.top - 60 : rect.bottom + 5) + 'px'
      }}
      onToggle={event => {
        if (event.newState === 'open') event.currentTarget.querySelector('button')?.focus({ preventScroll: true })
      }}>
      <button className="library-delete" type="button" disabled={busy}
        aria-label={workspace.name + ' veri setini sil'} onClick={event => {
          event.currentTarget.parentElement?.hidePopover()
          trigger.current?.focus({ preventScroll: true })
          onDelete(workspace)
        }}>
        <Trash2 size={16} /> Veri setini sil
      </button>
    </div>
  </>
}

export function DatasetLibrary({ workspaces, activeId, busy, error, feedbackMessage, onUpload, onOpen, onDelete, onDismiss }: DatasetListProps & {
  error: string
  feedbackMessage?: string
  onDismiss: () => void
}) {
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState('new')
  const needle = foldSearch(query)
  const filtered = workspaces.filter((workspace) => foldSearch(workspace.name).includes(needle))

  if (order === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true }))
  if (order === 'rows') filtered.sort((a, b) => b.rowCount - a.rowCount)

  return (
    <Dialog animateDismiss title="Tüm veri setleri" description={`${formatNumber(workspaces.length)} veri seti`} className="library-dialog" busy={busy} onDismiss={onDismiss}>
      <span className="sr-only" role="status">{feedbackMessage}</span>
      <div className="dialog-body">
        <SearchField aria-label="Dosya adına göre ara" name="dataset-search" placeholder="Veri seti ara…" value={query} onValueChange={setQuery} />
        <div className="library-tools">
          <SelectBox label="Sıralama" value={order} onChange={setOrder} searchable={false}
            options={[{ value: 'new', label: 'En yeni' }, { value: 'name', label: 'Ada göre' }, { value: 'rows', label: 'En çok satır' }]} />
          <CsvUpload busy={busy} onUpload={async file => {
            const failure = await onUpload(file)
            if (!failure) onDismiss()
            return failure
          }} />
        </div>
        {error ? <p className="dialog-error" role="alert">{error}</p> : null}
        <ul className="library-entries" onScroll={event => event.currentTarget.querySelector<HTMLElement>('.library-menu:popover-open')?.hidePopover()}>
          {filtered.map((workspace) => (
            <li key={workspace.id} data-active={workspace.id === activeId}>
              <DatasetButton workspace={workspace} active={workspace.id === activeId} busy={busy} onOpen={() => onOpen(workspace)} />
              {!workspace.isDemo && <DatasetActions workspace={workspace} busy={busy} onDelete={onDelete} />}
            </li>
          ))}
        </ul>
        {filtered.length === 0 ? <p className="picker-empty" role="status">Dosya adına uyan veri seti bulunamadı.</p> : null}
      </div>
    </Dialog>
  )
}

export function DatasetDeletion({ workspace, busy, error, onConfirm, onDismiss }: {
  workspace: Workspace
  busy: boolean
  error: string
  onConfirm: () => void
  onDismiss: () => void
}) {
  return (
    <ConfirmationDialog title="Veri seti silinsin mi?" confirmLabel="Veri setini sil" pendingLabel="Siliniyor…"
      busy={busy} error={error} onConfirm={onConfirm} onDismiss={onDismiss}>
      <strong translate="no">{workspace.name}</strong> ve bu dosyaya bağlı sütun seçimleri ve notlar tarayıcıdan silinecek.
    </ConfirmationDialog>
  )
}
