import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

const threshold = .05
// Wheel events expose displacement, not whether fingers are still touching.
function wheelReleaseDelay({ distance, width }: Motion) {
  // Reserve the correction window for small movements near the threshold.
  return Math.abs(distance) <= width * .10 ? 340 : 45
}

interface Motion {
  fallback: number
  origin: number
  width: number
  stride: number
  distance: number
}

// Measure intent against visible width. The gap only affects translation.
function destination({ origin, distance, width, fallback }: Motion) {
  if (Math.abs(distance) <= width * threshold) return fallback
  return distance > 0 ? Math.floor(origin) + 1 : Math.ceil(origin) - 1
}

export function useCarousel(last: number) {
  const [index, setIndex] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const position = useRef(0)
  const target = useRef(0)
  const frame = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const tail = useRef({ direction: 0, until: 0, reverse: 0, width: 0 })
  const wheel = useRef<Motion | null>(null)
  const pointer = useRef<(Motion & { id: number; x: number; y: number; moved: boolean; right: boolean }) | null>(null)
  const suppress = useRef<'click' | 'menu' | null>(null)

  // A single fractional page drives both the slide track and the indicator.
  const paint = useCallback((page: number) => {
    position.current = page
    root.current?.style.setProperty('--page', String(page))
    root.current?.style.setProperty('--stretch', String(1 + .45 * Math.abs(Math.sin(Math.PI * page))))
  }, [])

  const stop = useCallback(() => {
    clearTimeout(timer.current)
    wheel.current = null
    cancelAnimationFrame(frame.current)
    frame.current = 0
  }, [])

  const begin = useCallback((): Motion => {
    stop()
    return {
      fallback: target.current, origin: position.current, distance: 0,
      width: viewport.current!.getBoundingClientRect().width,
      stride: track.current!.getBoundingClientRect().width,
    }
  }, [stop])

  const go = useCallback((next: number, release = false) => {
    stop()
    if (!release) tail.current.direction = 0
    const end = clamp(next, 0, last)
    target.current = end
    setIndex(end)
    const from = position.current
    const gap = end - from
    const node = viewport.current!
    if (!gap || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(end)
      delete node.dataset.moving
      return
    }
    node.dataset.moving = 'true'
    const start = performance.now()
    const duration = release ? 160 + 230 * Math.abs(gap) : 500
    function tick(now: number) {
      const t = clamp((now - start) / duration, 0, 1)
      const progress = release ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t)
      paint(t === 1 ? end : from + gap * progress)
      if (t < 1) frame.current = requestAnimationFrame(tick)
      else {
        frame.current = 0
        delete node.dataset.moving
      }
    }
    frame.current = requestAnimationFrame(tick)
  }, [last, paint, stop])

  const move = useCallback((motion: Motion, distance: number) => {
    motion.distance = distance
    if (frame.current) return
    if (!viewport.current!.dataset.moving) viewport.current!.dataset.moving = 'true'
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      const raw = motion.origin + motion.distance / motion.stride
      const limit = clamp(raw, Math.max(0, Math.ceil(motion.origin) - 1), Math.min(last, Math.floor(motion.origin) + 1))
      const resistance = pointer.current && (raw < 0 || raw > last) ? .09 * Math.tanh((raw - limit) * 2) : 0
      paint(limit + resistance)
    })
  }, [last, paint])

  useEffect(() => {
    const node = viewport.current
    if (!node || !last) return
    const onWheel = (event: WheelEvent) => {
      if (pointer.current || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.3) return
      event.preventDefault()
      const now = performance.now()
      const direction = Math.sign(event.deltaX)
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientWidth : 1
      let dx = event.deltaX * unit
      const burst = tail.current
      if (!wheel.current && burst.direction && (now < burst.until || frame.current)) {
        // Inertia can end with opposite-sign deltas. Don't cancel a committed
        // transition until the reverse gesture itself crosses the threshold.
        burst.until = now + 140
        if (direction === burst.direction) {
          burst.reverse = 0
          return
        }
        burst.reverse += dx
        if (Math.abs(burst.reverse) <= burst.width * threshold) return
        dx = burst.reverse
      }
      if (!wheel.current) {
        burst.direction = 0
        wheel.current = begin()
      }
      const motion = wheel.current
      // Keep a single wheel burst inside its adjacent slide, even on overshoot.
      const distance = motion.distance + dx
      const edge = direction < 0 ? 0 : last
      if (motion.origin === edge && Math.sign(distance) === direction) {
        tail.current = { direction, until: now + 140, width: motion.width, reverse: 0 }
        go(edge, true)
        return
      }
      move(motion, distance)
      clearTimeout(timer.current)
      const release = () => {
        if (wheel.current !== motion) return
        const next = destination(motion)
        if (next !== motion.fallback) tail.current = { direction: Math.sign(motion.distance), until: performance.now() + 140, width: motion.width, reverse: 0 }
        go(next, true)
      }
      if (Math.abs(distance) >= motion.stride) release()
      else timer.current = window.setTimeout(release, wheelReleaseDelay(motion))
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      node.removeEventListener('wheel', onWheel)
      stop()
    }
  }, [begin, last, move, go, stop])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    suppress.current = null
    if (!last || !event.isPrimary || ![0, 2].includes(event.button) || (event.target as Element).closest('input,select')) return
    tail.current.direction = 0
    pointer.current = { ...begin(), id: event.pointerId, x: event.clientX, y: event.clientY,
      right: event.button === 2, moved: false }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const motion = pointer.current
    if (motion?.id !== event.pointerId) return
    const dx = motion.x - event.clientX
    if (!motion.moved) {
      if (Math.abs(event.clientY - motion.y) > Math.abs(dx) + 5) { finish(event); return }
      if (Math.abs(dx) < 6) return
      event.currentTarget.setPointerCapture(event.pointerId)
      motion.moved = true
      suppress.current = motion.right ? 'menu' : 'click'
      event.currentTarget.dataset.dragging = 'true'
    }
    move(motion, dx)
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const motion = pointer.current
    if (motion?.id !== event.pointerId) return
    pointer.current = null
    delete event.currentTarget.dataset.dragging
    if (motion.moved && event.type === 'pointerup') go(destination(motion), true)
    else go(target.current, true)
  }

  return { root, track, index, go, bindings: {
    ref: viewport, onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) finish(event)
    },
    onPointerLeave: (event: PointerEvent<HTMLDivElement>) => { if (!pointer.current?.moved) finish(event) },
    onContextMenu: (event: React.MouseEvent) => {
      if (suppress.current === 'menu' && event.button === 2) { event.preventDefault(); suppress.current = null }
    },
    onClickCapture: (event: React.MouseEvent) => {
      if (suppress.current === 'click' && event.detail) { event.stopPropagation(); suppress.current = null }
    },
  } }
}
