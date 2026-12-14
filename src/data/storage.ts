import type { ColumnKind, Dataset, DatasetNote, Workspace } from './types'
import { applyWorkspaceEdit, type NoteConflict, type WorkspaceEdit } from './workspace'

const activeKey = 'veri-atlasi.active.v1'
const validKinds = new Set<ColumnKind>(['number', 'category', 'date', 'id', 'text', 'empty'])
let database: Promise<IDBDatabase> | undefined

export class WorkspaceStateError extends Error {
  constructor(message = 'Çalışma kaydı güncellenemedi.') {
    super(message)
    this.name = 'WorkspaceStateError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function validTimestamp(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && Number.isFinite(new Date(value).getTime())
    ? value
    : null
}

function parseWorkspace(raw: unknown): Workspace | undefined {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.name !== 'string' || !raw.name) {
    return undefined
  }
  const legacyRoles = Array.isArray(raw.roles) ? raw.roles.length : 0
  const rowCount = typeof raw.rowCount === 'number' && Number.isFinite(raw.rowCount) && raw.rowCount >= 0
    ? Math.trunc(raw.rowCount)
    : 0
  const columnCount = typeof raw.columnCount === 'number' && Number.isFinite(raw.columnCount) && raw.columnCount >= 0
    ? Math.trunc(raw.columnCount)
    : legacyRoles
  const uploadedAt = typeof raw.uploadedAt === 'number' && Number.isFinite(raw.uploadedAt) ? raw.uploadedAt : undefined
  const lastOpenedAt = typeof raw.lastOpenedAt === 'number' && Number.isFinite(raw.lastOpenedAt) ? raw.lastOpenedAt : undefined

  let overrides: Record<number, ColumnKind> | undefined
  if (isRecord(raw.overrides)) {
    const cleanOverrides: Record<number, ColumnKind> = {}
    for (const [key, kind] of Object.entries(raw.overrides)) {
      if (/^\d+$/.test(key) && typeof kind === 'string' && validKinds.has(kind as ColumnKind)) {
        cleanOverrides[Number(key)] = kind as ColumnKind
      }
    }
    overrides = cleanOverrides
  }

  const notes: DatasetNote[] = []
  if (Array.isArray(raw.notes)) {
    raw.notes.forEach((item, index) => {
      if (!isRecord(item) || typeof item.text !== 'string') return
      notes.push({
        id: typeof item.id === 'string' && item.id ? item.id : `restored-${index}`,
        title: typeof item.title === 'string' ? item.title : '',
        text: item.text,
        columnIndex: typeof item.columnIndex === 'number' && Number.isInteger(item.columnIndex) && item.columnIndex >= 0
          ? item.columnIndex
          : null,
        updatedAt: validTimestamp(item.updatedAt),
      })
    })
  } else if (isRecord(raw.notes)) {
    if (typeof raw.notes.general === 'string' && raw.notes.general.trim()) {
      notes.push({ id: 'legacy-general', title: 'Genel not', text: raw.notes.general, columnIndex: null, updatedAt: null })
    }
    if (isRecord(raw.notes.columns)) {
      for (const [column, text] of Object.entries(raw.notes.columns)) {
        if (/^\d+$/.test(column) && typeof text === 'string' && text.trim()) {
          notes.push({ id: `legacy-column-${column}`, title: '', text, columnIndex: Number(column), updatedAt: null })
        }
      }
    }
  }

  return {
    ...(raw as unknown as Workspace),
    id: raw.id,
    name: raw.name,
    rowCount,
    columnCount,
    isDemo: Boolean(raw.isDemo),
    uploadedAt,
    lastOpenedAt,
    overrides,
    notes,
  }
}

function isValidDatasetSource(raw: unknown): raw is Dataset {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.name !== 'string' || !raw.name) {
    return false
  }
  if (typeof raw.delimiter !== 'string' || !Array.isArray(raw.columns) || !raw.columns.length) return false
  if (!raw.columns.every((col) => isRecord(col) && typeof col.name === 'string')) return false
  const width = raw.columns.length
  return Array.isArray(raw.rows) && raw.rows.length > 0 && raw.rows.every((row) =>
    Array.isArray(row) && row.length >= width && row.every((cell) => typeof cell === 'string'),
  )
}

export function hasValidDatasetProfile(dataset: Dataset): boolean {
  if (typeof dataset.missingCells !== 'number' || !Number.isFinite(dataset.missingCells)) return false
  if (typeof dataset.duplicateRows !== 'number' || !Number.isFinite(dataset.duplicateRows)) return false
  return dataset.columns.every((col) => {
    if (!validKinds.has(col.kind) || !validKinds.has(col.inferred)) return false
    if (typeof col.present !== 'number' || typeof col.missing !== 'number' || typeof col.unique !== 'number') return false
    if (!Array.isArray(col.bars) || !Array.isArray(col.topCounts)) return false
    if (!isRecord(col.rare) || typeof col.rare.categories !== 'number' || typeof col.rare.rows !== 'number') return false
    if (col.kind === 'number' && (!isRecord(col.numeric) || typeof col.numeric.mean !== 'number' || typeof col.numeric.median !== 'number')) {
      return false
    }
    if (col.kind === 'date' && (!isRecord(col.calendar) || typeof col.calendar.first !== 'string' || typeof col.calendar.last !== 'string')) {
      return false
    }
    return true
  })
}

function openDatabase() {
  if (database) return database
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('veri-atlasi', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('datasets', { keyPath: 'id' })
      request.result.createObjectStore('workspaces', { keyPath: 'id' })
    }
    request.onsuccess = () => {
      const connection = request.result
      const clearConnection = () => {
        if (database === opening) database = undefined
      }
      connection.onclose = clearConnection
      connection.onversionchange = () => {
        connection.close()
        clearConnection()
      }
      resolve(connection)
    }
    request.onerror = () => reject(request.error)
  })
  database = opening
  void opening.catch(() => {
    if (database === opening) database = undefined
  })
  return opening
}

export function createWorkspace(dataset: Dataset): Workspace {
  return {
    id: dataset.id,
    name: dataset.name,
    rowCount: dataset.rows.length,
    isDemo: dataset.isDemo,
    columnCount: dataset.columns.length,
    notes: [],
  }
}

export async function listWorkspaces(): Promise<Workspace[]> {
  const connection = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = connection.transaction('workspaces').objectStore('workspaces').getAll()
    request.onsuccess = () => {
      const entries = Array.isArray(request.result) ? request.result : []
      resolve(entries.flatMap((entry) => {
        const workspace = parseWorkspace(entry)
        return workspace ? [workspace] : []
      }))
    }
    request.onerror = () => reject(request.error)
  })
}

export async function readDataset(id: string): Promise<Dataset | undefined> {
  const connection = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = connection.transaction('datasets').objectStore('datasets').get(id)
    request.onsuccess = () => resolve(isValidDatasetSource(request.result) ? request.result : undefined)
    request.onerror = () => reject(request.error)
  })
}

function recordTransaction(connection: IDBDatabase, stores: string[], write: (transaction: IDBTransaction) => void) {
  return new Promise<void>((resolve, reject) => {
    const transaction = connection.transaction(stores, 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Çalışma kaydı güncellenemedi.'))
    write(transaction)
  })
}

export async function saveDatasetProfile(profile: Dataset) {
  const connection = await openDatabase()
  await recordTransaction(connection, ['datasets'], (transaction) => {
    const store = transaction.objectStore('datasets')
    const request = store.get(profile.id)
    request.onsuccess = () => {
      const current = request.result as Dataset | undefined
      if (!current || (current.profileVersion ?? 0) >= (profile.profileVersion ?? 0)) return
      const { profileVersion, columns, missingCells, duplicateRows } = profile
      store.put({ ...current, profileVersion, columns, missingCells, duplicateRows })
    }
  })
}

async function commitWorkspace(
  seed: Workspace,
  change: (current: Workspace) => Workspace | undefined,
  dataset?: Dataset,
) {
  const connection = await openDatabase()
  const stores = dataset ? ['workspaces', 'datasets'] : ['workspaces']
  let committed: Workspace | undefined
  let stateRejected = false
  await recordTransaction(connection, stores, (transaction) => {
    const store = transaction.objectStore('workspaces')
    const request = store.get(seed.id)
    request.onsuccess = () => {
      const stored = parseWorkspace(request.result)
      if (!stored && !dataset && !seed.isDemo) {
        stateRejected = true
        transaction.abort()
        return
      }
      const current = stored ?? seed
      committed = change(current)
      if (stored && committed === current) return
      if (!committed) {
        stateRejected = true
        transaction.abort()
        return
      }
      store.put(committed)
      if (dataset) transaction.objectStore('datasets').put(dataset)
    }
  }).catch((error) => {
    if (stateRejected) throw new WorkspaceStateError()
    throw error
  })
  if (!committed) throw new WorkspaceStateError()
  return committed
}

export function importDataset(dataset: Dataset, uploadedAt: number) {
  return commitWorkspace(createWorkspace(dataset), (stored) => ({
    ...stored, name: dataset.name, rowCount: dataset.rows.length, columnCount: dataset.columns.length, uploadedAt,
  }), dataset)
}

export async function editWorkspace(seed: Workspace, edit: WorkspaceEdit, pendingDataset?: Dataset) {
  let conflict: NoteConflict | undefined
  const workspace = await commitWorkspace(seed, (stored) => {
    const edited = applyWorkspaceEdit(stored, edit)
    if (edited && 'current' in edited) {
      conflict = edited
      return stored
    }
    if (!edited || !pendingDataset) return edited
    return { ...edited, name: pendingDataset.name, rowCount: pendingDataset.rows.length, uploadedAt: seed.uploadedAt }
  }, pendingDataset)
  return { workspace, conflict }
}

export async function removeWorkspace(id: string) {
  const connection = await openDatabase()
  await recordTransaction(connection, ['workspaces', 'datasets'], (transaction) => {
    transaction.objectStore('workspaces').delete(id)
    transaction.objectStore('datasets').delete(id)
  })
}

export function readActiveDataset() {
  try {
    return localStorage.getItem(activeKey)
  } catch {
    return null
  }
}

export function rememberActiveDataset(id: string) {
  try {
    localStorage.setItem(activeKey, id)
  } catch {
    // The datasets remain accessible through IndexedDB when localStorage is restricted.
  }
}
