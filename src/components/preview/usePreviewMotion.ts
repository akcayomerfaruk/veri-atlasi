import { useLayoutEffect, useRef } from 'react'

// Capture only the surface being changed, never the individual table cells.
export function usePreviewMotion() {
  const ref = useRef<HTMLDivElement>(null)
  const pending = useRef<{ height: number; direction?: number } | null>(null)
  const active = useRef<Animation[]>([])

  function capture(direction?: number) {
    const node = ref.current
    if (!node || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    pending.current = { height: node.offsetHeight, direction }
  }

  useLayoutEffect(() => {
    const node = ref.current
    const before = pending.current
    pending.current = null
    if (!node || !before) return
    active.current.forEach(animation => animation.cancel())
    active.current = []
    const easing = getComputedStyle(node).getPropertyValue('--ease-out').trim()
    const height = node.offsetHeight
    if (before.height !== height) {
      active.current.push(node.animate([
        { height: before.height + 'px', overflow: 'clip' },
        { height: height + 'px', overflow: 'clip' },
      ], { duration: 240, easing }))
    }
    if (before.direction !== undefined) {
      const x = Math.sign(before.direction) * 8
      active.current.push(node.animate([
        { opacity: .55, translate: x ? x + 'px 0' : '0 4px' },
        { opacity: 1, translate: '0 0' },
      ], { duration: 210, easing }))
    }
  })
  return { ref, capture }
}
