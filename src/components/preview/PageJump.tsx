import { useId, useRef } from 'react'
import { ArrowRight, Ellipsis } from 'lucide-react'

export function PageJump({ pages, onPage }: { pages: number; onPage: (page: number) => void }) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type="button" ref={trigger} popoverTarget={id} aria-label="Sayfaya git">
        <Ellipsis size={16} aria-hidden="true" />
      </button>
      <form id={id} popover="auto" className="page-jump"
        onBeforeToggle={event => {
          if (event.newState !== 'open' || !trigger.current) return
          const rect = trigger.current.getBoundingClientRect()
          const form = event.currentTarget
          form.reset()
          form.style.left = Math.max(8, Math.min(rect.left, document.documentElement.clientWidth - 200)) + 'px'
          form.style.bottom = (window.innerHeight - rect.top + 6) + 'px'
        }}
        onToggle={event => {
          if (event.newState === 'open') event.currentTarget.querySelector('input')?.focus({ preventScroll: true })
        }}
        onSubmit={event => {
          event.preventDefault()
          const target = Number(new FormData(event.currentTarget).get('page'))
          event.currentTarget.hidePopover()
          onPage(target - 1)
        }}>
        <label htmlFor={id + '-page'}>Sayfaya git · 1–{pages}</label>
        <input id={id + '-page'} type="number" inputMode="numeric" required min={1} max={pages} name="page" />
        <button aria-label="Git" type="submit"><ArrowRight size={16} /></button>
      </form>
    </>
  )
}
