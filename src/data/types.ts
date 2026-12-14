export type ColumnKind = 'number' | 'category' | 'date' | 'id' | 'text' | 'empty'

export interface ChartBar {
  label: string
  count: number
}

export interface NumericSummary {
  min: number
  max: number
  mean: number
  skewness: number | null
  standardDeviation: number | null
  q1: number
  median: number
  q3: number
}

export interface ColumnProfile {
  name: string
  kind: ColumnKind
  inferred: ColumnKind
  numericCandidate: NumericSummary | null
  topCounts: number[]
  rare: { categories: number; rows: number }
  calendar: { first: string; last: string; years: number } | null
  singletonCount: number
  outlierCount: number | null
  present: number
  missing: number
  unique: number
  numeric: NumericSummary | null
  bars: ChartBar[]
}

export interface Dataset {
  profileVersion?: number
  id: string
  name: string
  isDemo: boolean
  delimiter: string
  columns: ColumnProfile[]
  rows: string[][]
  missingCells: number
  duplicateRows: number
}

export interface DatasetNote {
  id: string
  title: string
  text: string
  columnIndex: number | null
  updatedAt: number | null
}

export interface Workspace {
  id: string
  name: string
  rowCount: number
  isDemo: boolean
  uploadedAt?: number
  lastOpenedAt?: number
  overrides?: Record<number, ColumnKind>
  columnCount: number
  notes: DatasetNote[]
}
