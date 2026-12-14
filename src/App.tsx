import { applyKinds } from './data/columnTypes'
import { useMemo, useEffect, useRef, useState } from 'react'
import { AlertCircle, NotebookPen } from 'lucide-react'
import { ColumnDetails } from './components/ColumnDetails'
import { DatasetDeletion, DatasetLibrary } from './components/DatasetLibrary'
import { DatasetNotes } from './components/DatasetNotes'
import { NoteEditor } from './components/NoteEditor'
import { DatasetFindings } from './components/DatasetFindings'
import { DatasetOverview } from './components/DatasetOverview'
import { SuccessToast, type SuccessFeedback } from './components/SuccessToast'
import { WorkspaceHeader, sections, type Section } from './components/WorkspaceHeader'
import { analyzeFile, loadAnalyzedDataset } from './data/analysis'
import { demo, demoById, demoNotes } from './data/demo'
import { createWorkspace, editWorkspace, importDataset, listWorkspaces, readActiveDataset, rememberActiveDataset, removeWorkspace, WorkspaceStateError } from './data/storage'
import type { Dataset, DatasetNote, Workspace } from './data/types'
import { applyWorkspaceEdit, type WorkspaceEdit } from './data/workspace'

type SaveStatus = 'saved' | 'saving' | 'failed'

const demoWorkspace: Workspace = { ...createWorkspace(demo), notes: demoNotes }

function mergeDemoWorkspace(saved?: Workspace): Workspace {
  return {
    ...demoWorkspace,
    ...saved,
    id: demoWorkspace.id,
    name: demoWorkspace.name,
    isDemo: true,
    rowCount: demoWorkspace.rowCount,
    columnCount: demoWorkspace.columnCount,
  }
}

export default function App() {
  const [section, setSection] = useState<Section>('overview')
  const [source, setDataset] = useState(demo)
  const [workspaces, setWorkspaces] = useState<Workspace[]>([demoWorkspace])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved')
  const [notesColumn, setNotesColumn] = useState<number | null>(null)
  const [columnIndex, setColumnIndex] = useState(0)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [loadingLibrary, setLoadingLibrary] = useState(false)
  const [deletion, setDeletion] = useState<Workspace | null>(null)
  const [deletionError, setDeletionError] = useState('')
  const [editing, setEditing] = useState<{ note: DatasetNote; existing: boolean } | null>(null)
  const [feedback, setFeedback] = useState<SuccessFeedback | null>(null)
  const saveSequence = useRef(0)
  const persistedSave = useRef(true)
  const unsavedDatasets = useRef(new Map<string, Dataset>())
  const workspace = workspaces.find(({ id }) => id === source.id) ?? demoWorkspace
  const dataset = useMemo(() => applyKinds(source, workspace.overrides), [source, workspace.overrides])
  const orderedWorkspaces = [...workspaces].sort((a, b) =>
    Number(a.isDemo) - Number(b.isDemo) ||
    (b.uploadedAt ?? b.lastOpenedAt ?? 0) - (a.uploadedAt ?? a.lastOpenedAt ?? 0) ||
    a.name.localeCompare(b.name, 'tr'),
  )
  const showQuickNote = section === 'overview' || section === 'columns' || section === 'quality'

  useEffect(() => {
    let cancelled = false
    async function restore() {
      try {
        const saved = await listWorkspaces()
        const savedDemo = saved.find(({ id }) => id === demo.id)
        const items = [mergeDemoWorkspace(savedDemo), ...saved.filter(({ id }) => id !== demo.id)]
        const activeId = readActiveDataset()
        const matched = items.find(({ id }) => id === activeId)
        const active = matched ?? items[0]
        const restored = active.isDemo ? demoById(active.id) : await loadAnalyzedDataset(active.id).catch(() => undefined)
        if (cancelled) return
        setWorkspaces(items)
        setDataset(restored ?? demo)
        if (!restored) {
          rememberActiveDataset(demo.id)
          setError('Son veri seti açılamadı. Kayıtlı dosyalar listesinden yeniden dene.')
        } else if (activeId !== null && !matched) {
          rememberActiveDataset(active.id)
        }
      } catch {
        if (!cancelled) setError('Kayıtlı veri setleri açılamadı. Veri seti listesini yeniden açmayı dene.')
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void restore()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 3000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  function publishWorkspace(next: Workspace) {
    setWorkspaces((items) => items.some(({ id }) => id === next.id)
      ? items.map((item) => item.id === next.id ? next : item)
      : [...items, next])
  }

  async function updateWorkspace(edit: WorkspaceEdit) {
    const sequence = ++saveSequence.current
    const pendingDataset = unsavedDatasets.current.get(workspace.id)
    setSaveStatus('saving')
    persistedSave.current = false
    try {
      const { workspace: saved, conflict } = await editWorkspace(workspace, edit, pendingDataset)
      if (!conflict) {
        persistedSave.current = true
        if (pendingDataset) {
          unsavedDatasets.current.delete(saved.id)
          if (source.id === saved.id) rememberActiveDataset(saved.id)
        }
      }
      publishWorkspace(saved)
      if (saveSequence.current === sequence) setSaveStatus('saved')
      return conflict ?? true
    } catch (reason) {
      if (saveSequence.current === sequence) setSaveStatus('failed')
      if (reason instanceof WorkspaceStateError) return false
      const fallback = applyWorkspaceEdit(workspace, edit)
      if (!fallback || 'current' in fallback) return fallback ?? false
      if (!workspace.isDemo) unsavedDatasets.current.set(workspace.id, pendingDataset ?? source)
      publishWorkspace(fallback)
      return true
    }
  }

  function activate(next: Dataset, persist = !unsavedDatasets.current.has(next.id)) {
    setDataset(next)
    setColumnIndex(0)
    setSection('overview')
    if (persist) setSaveStatus('saved')
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (persist) rememberActiveDataset(next.id)
  }

  function navigate(next: Section, initialColumn?: number) {
    if (next === section) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (next === 'columns') setColumnIndex(initialColumn ?? 0)
    if (next === 'notes') setNotesColumn(initialColumn ?? null)
    setSection(next)
  }

  async function upload(file: File) {
    setError('')
    setBusy(true)
    try {
      const next = await analyzeFile(file)
      const uploadedAt = Date.now()
      try {
        publishWorkspace(await importDataset(next, uploadedAt))
        unsavedDatasets.current.delete(next.id)
        setSaveStatus('saved')
      } catch {
        unsavedDatasets.current.set(next.id, next)
        const stored = workspaces.find(({ id }) => id === next.id)
        publishWorkspace({
          ...(stored ?? createWorkspace(next)),
          name: next.name,
          rowCount: next.rows.length,
          columnCount: next.columns.length,
          uploadedAt,
        })
        setSaveStatus('failed')
      }
      activate(next)
      return null
    } catch (reason) {
      return reason instanceof Error ? reason.message : 'CSV okunamadı.'
    } finally {
      setBusy(false)
    }
  }

  async function showDatasets() {
    setError('')
    setLibraryOpen(true)
    setLoadingLibrary(true)
    try {
      const saved = await listWorkspaces()
      const savedDemo = mergeDemoWorkspace(saved.find(({ id }) => id === demo.id))
      const savedIds = new Set(saved.map(({ id }) => id))
      setWorkspaces((items) => [
        savedDemo,
        ...saved.filter(({ id }) => id !== demo.id),
        ...items.filter(({ id }) => !savedIds.has(id) && unsavedDatasets.current.has(id)),
      ])
      if (!dataset.isDemo && !savedIds.has(dataset.id) && !unsavedDatasets.current.has(dataset.id)) activate(demo)
    } catch {
      setError('Kayıtlı veri setleri yenilenemedi. Tekrar açmayı dene.')
    } finally {
      setLoadingLibrary(false)
    }
  }

  async function openWorkspace(item: Workspace) {
    if (item.id === dataset.id) return true
    setError('')
    setBusy(true)
    try {
      const next = item.isDemo ? demoById(item.id) : unsavedDatasets.current.get(item.id) ?? await loadAnalyzedDataset(item.id)
      if (!next) throw new Error('Bu dosya tarayıcıdan açılamadı. Aynı CSV’yi yeniden yükle.')
      activate(next)
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Veri seti açılamadı.')
      return false
    } finally {
      setBusy(false)
    }
  }

  function askToDelete(item: Workspace) {
    setDeletionError('')
    setDeletion(item)
  }

  async function deleteDataset() {
    if (!deletion || deletion.isDemo || busy) return
    setDeletionError('')
    setBusy(true)
    const unsaved = unsavedDatasets.current.has(deletion.id)
    try {
      await removeWorkspace(deletion.id).catch((reason) => {
        if (!unsaved) throw reason
      })
      unsavedDatasets.current.delete(deletion.id)
      const remaining = orderedWorkspaces.filter(({ id }) => id !== deletion.id)
      if (dataset.id === deletion.id) {
        const fallback = remaining.find(({ isDemo }) => !isDemo)
        const next = fallback
          ? (unsavedDatasets.current.get(fallback.id) ?? await loadAnalyzedDataset(fallback.id).catch(() => undefined))
          : undefined
        activate(next ?? demo)
      }
      setWorkspaces(remaining)
      setDeletion(null)
      setFeedback({ message: 'Veri seti silindi', timestamp: Date.now() })
    } catch {
      setDeletionError('Veri seti silinemedi. Yeniden dene.')
    } finally {
      setBusy(false)
    }
  }

  function newNote(scope: number | null) {
    setEditing({
      note: { id: crypto.randomUUID(), title: '', text: '', columnIndex: scope, updatedAt: null },
      existing: false,
    })
  }

  async function saveNote(note: DatasetNote, original?: DatasetNote) {
    const saved = await updateWorkspace({ type: 'save-note', note, original })
    if (saved === true && persistedSave.current) setFeedback({ message: 'Kaydedildi', timestamp: Date.now() })
    return saved
  }

  async function deleteNote(original: DatasetNote) {
    const saved = await updateWorkspace({ type: 'delete-note', original })
    if (saved === true && persistedSave.current) setFeedback({ message: 'Not silindi.', timestamp: Date.now() })
    return saved
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main">İçeriğe geç</a>
      <WorkspaceHeader section={section} dataset={dataset} busy={busy} onNavigate={navigate}
        onShowDatasets={() => { void showDatasets() }} />
      <main id="main" className="main-content" tabIndex={-1}>
        <div className="content">
          {error ? <p className="error-message" role="alert"><AlertCircle size={19} aria-hidden="true" />{error}</p> : null}
          {saveStatus === 'failed' || unsavedDatasets.current.has(dataset.id) ? <p className="error-message" role="alert"><AlertCircle size={19} aria-hidden="true" />Değişiklik tarayıcıya kaydedilemedi.</p> : null}
          <h1 key={`title-${section}`} className="page-heading section-enter">{sections[section].title}</h1>
          <div className="section-enter" key={section} inert={busy}>
            {section === 'quality' ? <DatasetFindings key={dataset.id} dataset={dataset} inspect={index => navigate('columns', index)} note={newNote} /> : null}
            {section === 'overview' ? <DatasetOverview key={dataset.id} dataset={dataset} onInspect={index => navigate('columns', index)} /> : null}
            {section === 'columns' ? <ColumnDetails dataset={dataset}
              noteCount={workspace.notes.filter(note => note.columnIndex === columnIndex).length}
              onNotes={() => navigate('notes', columnIndex)} override={workspace.overrides?.[columnIndex]}
              onKind={(kind) => { void updateWorkspace({ type: 'set-kind', index: columnIndex, kind }) }} selected={columnIndex} onSelect={setColumnIndex} /> : null}
            {section === 'notes' ? <DatasetNotes key={dataset.id} dataset={dataset} notes={workspace.notes}
              initialColumn={notesColumn} onInspect={index => navigate('columns', index)} onNew={newNote}
              onEdit={(note) => setEditing({ note, existing: true })} /> : null}
          </div>
        </div>
        {showQuickNote ? <button type="button" className="primary-button quick-note" disabled={busy} onClick={() => newNote(section === 'columns' ? columnIndex : null)}><NotebookPen size={18} aria-hidden="true" /><span>Not al</span></button> : null}
      </main>
      <SuccessToast feedback={feedback} />
      {libraryOpen ? <DatasetLibrary onUpload={upload} workspaces={orderedWorkspaces} activeId={dataset.id} busy={busy || loadingLibrary} error={error}
        feedbackMessage={feedback?.message}
        onOpen={(item) => { void openWorkspace(item).then((opened) => { if (opened) setLibraryOpen(false) }) }}
        onDelete={askToDelete} onDismiss={() => setLibraryOpen(false)} /> : null}
      {deletion ? <DatasetDeletion workspace={deletion} busy={busy} error={deletionError} onDismiss={() => setDeletion(null)} onConfirm={() => { void deleteDataset() }} /> : null}
      {editing ? <NoteEditor key={editing.note.id} dataset={dataset} note={editing.note}
        onSave={saveNote} onDelete={editing.existing ? deleteNote : undefined} onDismiss={() => setEditing(null)} /> : null}
    </div>
  )
}
