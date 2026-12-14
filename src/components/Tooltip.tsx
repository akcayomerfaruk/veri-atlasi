import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './Tooltip.css'

export function Tooltip({ anchor, onClose, text, id }: { anchor: HTMLElement; onClose: () => void; text?: string; id?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const tip = ref.current!
    const rect = anchor.getBoundingClientRect()
    const left = Math.min(rect.left, document.documentElement.clientWidth - tip.offsetWidth - 10)
    const above = rect.top - tip.offsetHeight - 6
    tip.style.left = Math.max(10, left) + 'px'
    tip.style.top = Math.max(8, above >= 8 ? above : Math.min(rect.bottom + 6, innerHeight - tip.offsetHeight - 8)) + 'px'
    const closeOutside = (event: PointerEvent) => {
      if (!anchor.contains(event.target as Node)) onClose()
    }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('scroll', onClose, true)
    window.addEventListener('resize', onClose)
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      window.removeEventListener('scroll', onClose, true)
      window.removeEventListener('resize', onClose)
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [anchor, onClose])
  return createPortal(<div id={id} role="tooltip" ref={ref} className="atlas-tooltip">{text ?? anchor.textContent}</div>, document.body)
}

interface HintProps {
  label: string
  text: string
  children: ReactNode
  className: string
  onActivate?: () => void
}

export function HintButton({ label, text, children, className, onActivate }: HintProps) {
  const id = useId()
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const close = useCallback(() => setAnchor(null), [])
  return <>
    <button type="button" className={className} aria-label={label} aria-describedby={anchor ? id : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setAnchor(event.currentTarget) }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') close() }}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setAnchor(event.currentTarget) }}
      onBlur={close}
      onClick={event => {
        if (onActivate) { close(); onActivate() }
        else setAnchor(event.currentTarget)
      }}>{children}</button>
    {anchor && <Tooltip id={id} text={text} anchor={anchor} onClose={close} />}
  </>
}
