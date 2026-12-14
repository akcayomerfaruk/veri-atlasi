import type { ReactNode } from 'react'
import { useCarousel } from './useCarousel'

export interface Slide { title: string; content: ReactNode }

export function Carousel({ slides }: { slides: Slide[] }) {
  const last = slides.length - 1
  const { root, track, index, go, bindings } = useCarousel(last)

  return <div ref={root} className="carousel" data-swipe={last > 0} role="region" aria-label="Grafik görünümleri"
    onKeyDown={event => {
      if (!last || event.target instanceof HTMLInputElement) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const next = Math.max(0, Math.min(last, index + (event.key === 'ArrowRight' ? 1 : -1)))
      event.currentTarget.querySelectorAll<HTMLButtonElement>('.slide-controls button')[next]?.focus({ preventScroll: true })
      go(next)
    }}>
    <div className="slide-window" {...bindings}>
      <div ref={track} className="slide-track">
        {slides.map(({ title, content }, i) => <div className="slide" key={title} inert={index !== i} aria-label={title}>
          {content}
        </div>)}
      </div>
    </div>
    <div className="slide-footer">
      <span aria-live="polite">{slides[index].title}</span>
      {last > 0 && <div className="slide-controls">
        <span className="slide-indicator" aria-hidden="true" />
        {slides.map(({ title }, i) => <button type="button" key={title} aria-label={title} aria-current={index === i}
          onClick={() => go(i)}><i /></button>)}
      </div>}
    </div>
  </div>
}
