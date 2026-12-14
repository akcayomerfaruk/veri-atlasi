import type { ReactNode } from 'react'
import { Dialog } from './Dialog'

interface Props {
  title: string
  confirmLabel: string
  tone?: 'danger' | 'primary'
  busy?: boolean
  pendingLabel?: string
  error?: string
  children: ReactNode
  details?: ReactNode
  cancelLabel?: string
  onConfirm: () => void
  onDismiss: () => void
}

export function ConfirmationDialog({ title, confirmLabel, tone = 'danger', busy, pendingLabel, error, children, details, cancelLabel = 'Vazgeç', onConfirm, onDismiss }: Props) {
  return (
    <Dialog title={title} className="confirmation-dialog" busy={busy} onDismiss={onDismiss}>
      <div className="dialog-body">
        <p>{children}</p>
        {details}
        {error ? <p className="dialog-error" role="alert">{error}</p> : null}
        <div className="dialog-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={onDismiss}>{cancelLabel}</button>
          <button type="button" className={tone === 'primary' ? 'primary-button' : 'danger-button'} disabled={busy} onClick={onConfirm}>
            {busy && pendingLabel ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
