import { useEffect, useState } from 'react'
import type { Dataset } from '../data/types'
import type { Check, Finding } from '../data/findings'

type Report = Record<Check, Finding[]>
const cache = new WeakMap<Dataset, Report>()

export function useFindings(dataset: Dataset) {
  const [attempt, retry] = useState(0)
  const [failed, setFailed] = useState<Dataset>()
  const [, refresh] = useState(0)
  useEffect(() => {
    if (cache.has(dataset)) return
    const worker = new Worker(new URL('../data/findings.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Report>) => {
      cache.set(dataset, data)
      worker.terminate()
      refresh(value => value + 1)
    }
    worker.onerror = () => {
      worker.terminate()
      setFailed(dataset)
    }
    worker.postMessage(dataset)
    return () => worker.terminate()
  }, [dataset, attempt])
  return { report: cache.get(dataset), failed: failed === dataset,
    retry: () => { setFailed(undefined); retry(value => value + 1) } }
}
