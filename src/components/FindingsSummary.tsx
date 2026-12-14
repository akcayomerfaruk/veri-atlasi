import { useMemo } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { checks, type Check, type Finding } from '../data/findings'
import { formatNumber } from '../data/format'
import type { Dataset } from '../data/types'

type FindingsReport = Record<Check, Finding[]>

interface FindingsSummaryProps {
  dataset: Dataset
  report: FindingsReport
  eligibleCount: number
  selected?: string
  onSelectCheck: (key: Check) => void
  onInspectColumn: (index: number) => void
}

export function FindingsSummary({
  dataset,
  report,
  eligibleCount,
  selected,
  onSelectCheck,
  onInspectColumn,
}: FindingsSummaryProps) {
  const { activeChecks, topColumns } = useMemo(() => {
    const active = checks
      .map(([key, label]) => ({ key, label, count: report[key].length }))
      .filter(entry => entry.count > 0)

    const columnCounts = new Map<number, number>()
    for (const [key] of checks) {
      for (const finding of report[key]) {
        for (const columnIndex of new Set(finding.columns)) {
          columnCounts.set(columnIndex, (columnCounts.get(columnIndex) ?? 0) + 1)
        }
      }
    }

    const top = [...columnCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, 3)
      .map(([index, count]) => ({
        index,
        name: dataset.columns[index].name,
        count,
      }))

    return { activeChecks: active, topColumns: top }
  }, [dataset, report])

  return (
    <section className="panel findings-summary" aria-label="Bulgular özeti">
      <div className="findings-summary-head">
        <span
          className={`findings-summary-dot${activeChecks.length > 0 ? ' has-findings' : ''}`}
          aria-hidden="true"
        />
        <p className="findings-summary-title">
          {formatNumber(eligibleCount)} kontrolün {formatNumber(activeChecks.length)} tanesinde bulgu var
        </p>
      </div>

      {topColumns.length > 0 && (
        <div className="findings-summary-row">
          <span className="findings-summary-label">En çok etkilenen sütunlar</span>
          <div className="findings-summary-chips">
            {topColumns.map(({ index, name, count }) => (
              <button
                key={index}
                type="button"
                className="findings-column-chip"
                onClick={() => onInspectColumn(index)}
              >
                <span>
                  {name} · {formatNumber(count)} bulgu
                </span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {activeChecks.length > 0 && (
        <div className="findings-summary-row">
          <span className="findings-summary-label">Bulgulu kontroller</span>
          <div className="findings-summary-chips">
            {activeChecks.map(({ key, label, count }) => (
              <button
                key={key}
                type="button"
                className="findings-check-chip"
                aria-pressed={selected === key}
                onClick={() => onSelectCheck(key)}
              >
                <span>{label}</span> <b>{formatNumber(count)}</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
