import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  description?: string
  className?: string
  animateDismiss?: boolean
  busy?: boolean
  unsavedChanges?: boolean
  children: ReactNode
  onDismiss: () => void
}

export function Dialog({ title, description, className = '', animateDismiss, busy, unsavedChanges, children, onDismiss }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const returnFocus = useRef<Element | null>(null)
  const closing = useRef(false)
  function dismiss() {
    if (busy || closing.current) return
    const element = dialog.current
    if (!animateDismiss || !element || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDismiss()
      return
    }
    closing.current = true
    element.inert = true
    const exit = element.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.985) translateY(4px)' }],
      { duration: 130, easing: 'ease-in', fill: 'forwards' })
    exit.onfinish = onDismiss
  }
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    returnFocus.current ??= document.activeElement
    const opener = returnFocus.current
    const parent = opener?.closest('dialog')
    element.showModal()
    element.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true })

    return () => {
      element.close()
      queueMicrotask(() => {
        if (element.open || document.activeElement !== document.body) return
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
        if (document.activeElement === document.body && parent?.open) {
          parent.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
        }
      })
    }
  }, [])

  useEffect(() => {
    if (!unsavedChanges) return
    function confirmLeaving(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', confirmLeaving)
    return () => window.removeEventListener('beforeunload', confirmLeaving)
  }, [unsavedChanges])

  return (
    <dialog
      ref={dialog}
      className={`app-dialog ${className}`}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
    >
      <div className="dialog-surface">
        <header className="dialog-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? <p id={descriptionId}>{description}</p> : null}
          </div>
          <button type="button" className="icon-button" aria-label="Paneli kapat" disabled={busy} onClick={dismiss}>
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
