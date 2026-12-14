import { SearchField } from './SearchField'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { foldSearch } from '../data/format'

type PickerValue = number | string

interface PickerOption<Value extends PickerValue> {
  value: Value
  label: string
  detail?: string
}

interface Props<Value extends PickerValue> {
  label: string
  value: Value
  options: PickerOption<Value>[]
  onChange: (value: Value) => void
  placement?: 'top' | 'bottom'
  searchable?: boolean
  placeholder?: string
  searchPlaceholder?: string
}

const maxShownOptions = 80

export function SelectBox<Value extends PickerValue>({
  label, value, options, onChange, searchable = true, placement = 'bottom',
  placeholder = 'Seç', searchPlaceholder = 'Seçenek ara…',
}: Props<Value>) {
  const Chevron = placement === 'top' ? ChevronUp : ChevronDown
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlighted, setHighlighted] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const popover = useRef<HTMLDivElement>(null)
  const focusSearch = useRef(true)
  const listId = useId()
  const needle = searchable ? foldSearch(query) : ''
  const filtered = useMemo(() => needle ? options.filter((option) => foldSearch(option.label).includes(needle)) : options, [needle, options])
  const visible = searchable ? filtered.slice(0, maxShownOptions) : filtered
  const active = visible[highlighted] ? `${listId}-${highlighted}` : undefined
  const current = options.find((option) => option.value === value)

  useLayoutEffect(() => {
    if (!open) return
    const button = trigger.current
    const menu = popover.current
    if (!button || !menu) return
    const viewport = window.visualViewport
    const parentDialog = button.closest('dialog')
    const margin = 10
    const gap = 6
    const minimumRoom = 140
    const viewBottom = () => (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight)

    function place() {
      if (!button || !menu) return
      const anchor = button.getBoundingClientRect()
      const viewLeft = viewport?.offsetLeft ?? 0
      const viewRight = viewLeft + (viewport?.width ?? document.documentElement.clientWidth)
      const below = viewBottom() - anchor.bottom - gap - margin
      const above = anchor.top - (viewport?.offsetTop ?? 0) - gap - margin
      const upward = placement === 'top' && (above >= minimumRoom || above >= below)
      const preferredWidth = searchable ? Math.max(anchor.width, 225) : anchor.width
      const width = Math.min(preferredWidth, viewRight - viewLeft - 2 * margin)
      const left = Math.max(viewLeft + margin, Math.min(anchor.right - width, viewRight - margin - width))
      menu.style.width = `${width}px`
      menu.style.left = `${left}px`
      menu.style.maxHeight = `${Math.max(0, Math.min(278, upward ? above : below))}px`
      menu.dataset.placement = upward ? 'top' : 'bottom'
      menu.style.bottom = upward ? (window.innerHeight - anchor.top + gap) + 'px' : 'auto'
      menu.style.top = upward ? 'auto' : `${anchor.bottom + gap}px`
    }

    function makeRoom() {
      if (!button || !menu) return
      if (placement === 'bottom' && viewBottom() - button.getBoundingClientRect().bottom < minimumRoom + gap + margin) {
        button.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
        if (!parentDialog && viewBottom() - button.getBoundingClientRect().bottom < minimumRoom + gap + margin) {
          // The last row can be too close to the end of the document to scroll any further.
          menu.dataset.scrollRoom = ''
          button.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
        }
      }
      place()
    }

    menu.showPopover?.()
    makeRoom()
    function placeOnScroll(event: Event) {
      if (!(event.target instanceof Node && menu?.contains(event.target))) place()
    }
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    function placeAfterAncestorAnimation(event: AnimationEvent) {
      if (event.target === parentDialog) makeRoom()
      else if (event.target instanceof Element && button && event.target.contains(button)) place()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('animationend', placeAfterAncestorAnimation)
    window.addEventListener('resize', makeRoom)
    window.addEventListener('scroll', placeOnScroll, true)
    viewport?.addEventListener('resize', makeRoom)
    viewport?.addEventListener('scroll', place)
    const focusTarget = searchable && focusSearch.current ? input.current : list.current
    focusTarget?.focus({ preventScroll: true })
    return () => {
      if (menu.isConnected) menu.hidePopover?.()
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('animationend', placeAfterAncestorAnimation)
      window.removeEventListener('resize', makeRoom)
      window.removeEventListener('scroll', placeOnScroll, true)
      viewport?.removeEventListener('resize', makeRoom)
      viewport?.removeEventListener('scroll', place)
    }
  }, [open, searchable, placement])

  useEffect(() => {
    const items = list.current
    const option = items?.children[highlighted]
    if (!open || !items || !option) return
    const optionBounds = option.getBoundingClientRect()
    const listBounds = items.getBoundingClientRect()
    if (optionBounds.top < listBounds.top) items.scrollTop -= listBounds.top - optionBounds.top
    else if (optionBounds.bottom > listBounds.bottom) items.scrollTop += optionBounds.bottom - listBounds.bottom
  }, [open, highlighted, query])

  function openPicker(shouldFocusSearch: boolean) {
    focusSearch.current = shouldFocusSearch
    setQuery('')
    const currentIndex = options.findIndex((option) => option.value === value)
    setHighlighted(currentIndex < 0 || (searchable && currentIndex >= maxShownOptions) ? 0 : currentIndex)
    setOpen(true)
  }

  function select(option: PickerOption<Value>) {
    onChange(option.value)
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const delta = event.key === 'ArrowDown' ? 1 : -1
      setHighlighted((index) => Math.max(0, Math.min(visible.length - 1, index + delta)))
    } else if (event.key === 'Enter' && visible[highlighted]) {
      event.preventDefault()
      select(visible[highlighted])
    }
  }

  return (
    <div className="select-box" ref={root} onBlur={(event) => {
      if (event.relatedTarget instanceof Node && !root.current?.contains(event.relatedTarget)) setOpen(false)
    }}>
      <button
        ref={trigger}
        type="button"
        className="picker-button"
        aria-label={`${label}: ${current?.label ?? placeholder}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={(event) => open ? setOpen(false) : openPicker(event.detail === 0 || matchMedia('(pointer: fine)').matches)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault()
            openPicker(true)
          }
        }}
      >
        <span>{current?.label ?? placeholder}</span><Chevron size={16} aria-hidden="true" />
      </button>
      {open ? (
        <div className="picker-popover" popover="manual" ref={popover}>
          {searchable ? <SearchField
              ref={input}
              type="text"
              role="combobox"
              name="picker-search"
              aria-label={`${label} ara`}
              aria-expanded="true"
              aria-autocomplete="list"
              aria-controls={listId}
              aria-activedescendant={active}
              placeholder={searchPlaceholder}
              value={query}
              onValueChange={value => { setQuery(value); setHighlighted(0) }}
              onKeyDown={handleKeys}
            /> : null}
          <ul id={listId} role="listbox" aria-label={label} ref={list} className="picker-options"
            tabIndex={-1} aria-activedescendant={active} onKeyDown={handleKeys}>
            {visible.map((option, index) => (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={option.value === value}
                data-highlighted={highlighted === index}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(option)}
              >
                <span>{option.label}</span>
                {option.value === value ? <Check size={15} aria-hidden="true" /> : null}
                {option.detail ? <small>{option.detail}</small> : null}
              </li>
            ))}
          </ul>
          {visible.length === 0 ? <p className="picker-empty" role="status">Eşleşen seçenek bulunamadı.</p> : null}
          {filtered.length > visible.length ? <p className="picker-empty">Diğer seçenekler için aramayı daralt.</p> : null}
        </div>
      ) : null}
    </div>
  )
}
