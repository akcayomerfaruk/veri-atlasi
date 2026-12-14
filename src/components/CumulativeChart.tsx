import { useMemo, useState } from 'react'
import { cumulativeCount } from '../data/chartData'
import { formatNumber, formatPercent } from '../data/format'

export function CumulativeChart({ values }: { values: number[] }) {
  const [percent, setPercent] = useState(50)
  const min = values[0], max = values[values.length - 1]
  const threshold = (x: number) => min * (1 - x) + max * x
  const path = useMemo(() => {
    const scale = Math.max(Math.abs(min), Math.abs(max)) || 1
    const range = max / scale - min / scale
    let result = 'M0 100'
    for (let i = 0; i < values.length;) {
      const x = Math.round(800 * (values[i] / scale - min / scale) / range)
      do { i++ } while (i < values.length && Math.round(800 * (values[i] / scale - min / scale) / range) === x)
      result += 'H' + x + 'V' + (100 - i * 100 / values.length)
    }
    return result
  }, [values, min, max])
  const limit = threshold(percent / 100)
  const count = cumulativeCount(values, limit)
  const caption = '≤ ' + limit.toLocaleString('tr-TR', { maximumSignificantDigits: 16 }) + ' · ' + formatNumber(count) + ' kayıt · ' + formatPercent(count, values.length)
  return <figure className="ecdf">
    <figcaption>{caption}</figcaption>
    <div onPointerMove={event => {
      const box = event.currentTarget.getBoundingClientRect()
      if (event.pointerType === 'mouse') setPercent(Math.round(100 * (event.clientX - box.left) / box.width))
    }}>
      <svg viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={path + 'V100Z'} fill="#38836016"/>
        <path d={path} fill="none" stroke="var(--chart-fill)" vectorEffect="non-scaling-stroke" strokeWidth="2.5"/>
      </svg>
      <i style={{ left: percent + '%', bottom: 100 * count / values.length + '%' }} />
      <input type="range" aria-label="Kümülatif eşik" aria-valuetext={caption} value={percent} onChange={event => setPercent(+event.target.value)}/>
    </div>
    <footer><span>{formatNumber(min)}</span><span>{formatNumber(max)}</span></footer>
  </figure>
}
