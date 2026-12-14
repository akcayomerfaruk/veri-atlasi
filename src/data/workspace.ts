import type { ColumnKind, DatasetNote, Workspace } from './types'

export type WorkspaceEdit =
  | { type: 'set-kind'; index: number; kind: ColumnKind | 'auto' }
  | { type: 'save-note'; note: DatasetNote; original?: DatasetNote }
  | { type: 'delete-note'; original: DatasetNote }

export interface NoteConflict { current: DatasetNote }
export type NoteResult = boolean | NoteConflict

export function applyWorkspaceEdit(workspace: Workspace, edit: WorkspaceEdit): Workspace | NoteConflict | undefined {
  // Compare inside the same IndexedDB transaction as the write, including undated legacy notes.
  if ((edit.type === 'save-note' || edit.type === 'delete-note') && edit.original) {
    const original = edit.original
    const current = workspace.notes.find(note => note.id === original.id)
    if (!current) return undefined
    if (current.updatedAt !== original.updatedAt || current.title !== original.title ||
        current.text !== original.text || current.columnIndex !== original.columnIndex) return { current }
  }
  switch (edit.type) {
    case 'set-kind': {
      const overrides = { ...workspace.overrides }
      if (edit.kind === 'auto') delete overrides[edit.index]
      else overrides[edit.index] = edit.kind
      return { ...workspace, overrides }
    }
    case 'save-note': {
      const { note } = edit
      const exists = workspace.notes.some(({ id }) => id === note.id)
      if (!edit.original) return exists ? workspace : { ...workspace, notes: [...workspace.notes, note] }
      if (!exists) return undefined
      return { ...workspace, notes: workspace.notes.map((current) => current.id === note.id ? note : current) }
    }
    case 'delete-note':
      return { ...workspace, notes: workspace.notes.filter(({ id }) => id !== edit.original.id) }
  }
}
