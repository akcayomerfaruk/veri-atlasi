import { outlierBounds, parseNumericValue } from './profile'
import type { ChartBar, Dataset } from './types'

const discreteLimit = 12
const outlierSampleLimit = 8
const discreteNumbers = new Intl.NumberFormat('tr-TR', { maximumSignificantDigits: 17 })

export interface BoxPlotSummary {
  lowerFence: number
  upperFence: number
  lowerWhisker: number
  upperWhisker: number
  outlierCount: number
  outlierSample: number[]
  sampleTruncated: boolean
  candidates?: Outlier[]
}

export interface Outlier {
  row: number
  value: number
  side: 'lower' | 'upper'
}

export function describeNumericDistribution(dataset: Dataset, index: number, { includeRows = false } = {}) {
  const column = dataset.columns[index]
  const numeric = column.numeric
  if (!numeric) return null

  const decimalComma = dataset.delimiter !== ','
  const entries: { row: number; value: number }[] = []
  for (let i = 0; i < dataset.rows.length; i++) {
    const value = parseNumericValue(dataset.rows[i][index].trim(), decimalComma)
    if (value !== null) entries.push({ row: i + 1, value })
  }

  const bounds = outlierBounds(numeric, entries.length)
  const canMarkOutliers = bounds !== null
  const { lowerFence, upperFence } = bounds ?? { lowerFence: -Infinity, upperFence: Infinity }
  let lowerWhisker = canMarkOutliers ? Number.POSITIVE_INFINITY : numeric.min
  let upperWhisker = canMarkOutliers ? Number.NEGATIVE_INFINITY : numeric.max
  let lowestOutlier = Number.POSITIVE_INFINITY
  let highestOutlier = Number.NEGATIVE_INFINITY
  let outlierCount = 0
  const candidates: Outlier[] | undefined = includeRows ? [] : undefined
  const outliers = new Set<number>()
  const values: number[] = []
  const frequencies = new Map<number, number>()

  for (const { row, value } of entries) {
    values.push(value)
    if (frequencies.size <= discreteLimit) frequencies.set(value, (frequencies.get(value) ?? 0) + 1)

    if (canMarkOutliers && (value < lowerFence || value > upperFence)) {
      outlierCount++
      candidates?.push({ row, value, side: value < lowerFence ? 'lower' : 'upper' })
      lowestOutlier = Math.min(lowestOutlier, value)
      highestOutlier = Math.max(highestOutlier, value)
      if (outliers.size <= outlierSampleLimit) outliers.add(value)
    } else if (canMarkOutliers) {
      lowerWhisker = Math.min(lowerWhisker, value)
      upperWhisker = Math.max(upperWhisker, value)
    }
  }

  const discrete = frequencies.size <= discreteLimit
  const bars: ChartBar[] = discrete
    ? [...frequencies].sort(([a], [b]) => a - b).map(([value, count]) => ({ label: discreteNumbers.format(value), count }))
    : column.bars
  const outlierSample = outliers.size > outlierSampleLimit
    ? [lowestOutlier, highestOutlier]
    : [...outliers].sort((a, b) => a - b)
  const boxPlot: BoxPlotSummary | null = canMarkOutliers
    ? { lowerFence, upperFence, lowerWhisker, upperWhisker, outlierCount, outlierSample, candidates, sampleTruncated: outliers.size > outlierSampleLimit }
    : null

  return { discrete, bars, boxPlot, values: values.sort((a, b) => a - b) }
}
