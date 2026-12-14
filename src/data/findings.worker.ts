import { checks, inspectDataset } from './findings'
import type { Dataset } from './types'

self.onmessage = ({ data }: MessageEvent<Dataset>) => {
  const results = checks.map(([key]) => {
    const items = inspectDataset(data, key)
    if (key === 'missing' || key === 'outlier' || key === 'repeat') {
      items.sort((a, b) => b.rows.length - a.rows.length)
    }
    return [key, items]
  })
  self.postMessage(Object.fromEntries(results))
}
