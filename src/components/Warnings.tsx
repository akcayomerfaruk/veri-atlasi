import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { CircleAlert } from 'lucide-react'
import './workspaceDialogs.css'

const warningLimit = 3
type Warning = { id: number; message: string }
type RemoveWarning = (id: number) => void

function WarningItem({ item, leaving, remove }: { item: Warning; leaving: boolean; remove: RemoveWarning }) {
  useLayoutEffect(() => {
    const delay = leaving ? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180) : 3000
    const timer = window.setTimeout(() => remove(item.id), delay)
    return () => window.clearTimeout(timer)
  }, [item.id, leaving, remove])

  return <div className="warning-slot" aria-hidden={leaving}>
    <div>
      <div className="filter-warning" role="alert">
        <CircleAlert size={15} aria-hidden="true" />{item.message}
      </div>
    </div>
  </div>
}

function WarningStack({ items, remove }: { items: Warning[]; remove: RemoveWarning }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.showPopover?.()
    return () => { if (node.isConnected) node.hidePopover?.() }
  }, [])
  return <div ref={ref} className="filter-warnings" popover="manual">
    {items.map((item, index) => <WarningItem key={item.id} item={item}
      leaving={index < items.length - warningLimit} remove={remove} />)}
  </div>
}

export function useWarnings() {
  const sequence = useRef(0)
  const [warnings, setWarnings] = useState<Warning[]>([])
  const removeWarning = useCallback((id: number) => {
    setWarnings(items => items.filter(item => item.id !== id))
  }, [])
  function warn(message: string) {
    const item = { id: ++sequence.current, message }
    setWarnings(items => [...items.slice(-warningLimit), item])
  }
  return { warn, clear: () => setWarnings([]),
    stack: warnings.length > 0 && <WarningStack items={warnings} remove={removeWarning} /> }
}
