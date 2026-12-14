export interface SuccessFeedback {
  message: string
  timestamp: number
}

export function SuccessToast({ feedback }: { feedback: SuccessFeedback | null }) {
  const layer = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = layer.current
    if (!element?.showPopover) return
    // A new message belongs above any dialog opened since the previous one.
    if (element.matches(':popover-open')) element.hidePopover()
    if (feedback) element.showPopover()
  }, [feedback])

  return (
    <>
      <span className="sr-only" role="status">{feedback?.message}</span>
      <div ref={layer} className="success-toast-region" popover="manual" aria-hidden="true">
        {feedback ? (
          <div key={feedback.timestamp} className="success-toast">
            <svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle className="success-toast-ring" cx="12" cy="12" r="9" pathLength="1" />
              <path className="success-toast-check" d="m8 12 2.6 2.7 5.4-5.4" pathLength="1" />
            </svg>
            <span>{feedback.message}</span>
          </div>
        ) : null}
      </div>
    </>
  )
}
import { useLayoutEffect, useRef } from 'react'

