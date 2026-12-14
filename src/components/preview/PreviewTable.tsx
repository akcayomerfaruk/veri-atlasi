import { Tooltip } from '../Tooltip'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, FunnelX } from 'lucide-react'
import { columnKindLabel, formatNumber } from '../../data/format'
import type { Dataset } from '../../data/types'
import type { PreviewSort } from '../../data/sorting'
import { columnIcons } from '../columnIcons'

interface Props {
  dataset: Dataset
  visible: number[]
  rows: number[]
  sort: PreviewSort | null
  onSort: (column: number) => void
  onClear?: () => void
}

export function PreviewTable({ dataset, visible, rows, sort, onSort, onClear }: Props) {
  const viewport = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const close = useCallback(() => {
    window.clearTimeout(timer.current)
    setAnchor(null)
  }, [])
  const firstRow = rows[0]
  useLayoutEffect(() => {
    close()
    if (viewport.current) viewport.current.scrollTop = 0
    return () => window.clearTimeout(timer.current)
  }, [firstRow, sort, rows.length, close])

  return (
    <div className="preview-frame">
      <div ref={viewport} className="table-scroll soft-scroll" role="region" aria-label="CSV veri tablosu" tabIndex={0} onScroll={close}>
        {anchor && <Tooltip anchor={anchor} onClose={close} />}
        <table>
          <thead><tr>
            <th scope="col">#</th>
            {visible.map(index => {
              const item = dataset.columns[index]
              const Icon = columnIcons[item.kind]
              const direction = sort?.column === index ? sort.direction : undefined
              const Arrow = direction === 'ascending' ? ArrowUp : direction ? ArrowDown : ArrowUpDown
              const action = direction === 'descending' ? 'Özgün sıraya dön' : direction ? 'Azalan sırala' : 'Artan sırala'
              return (
                <th key={index} scope="col" aria-sort={direction} className={item.kind === 'number' ? 'numeric' : undefined}>
                  <button type="button" className="sort-column" aria-label={item.name + ' ' + columnKindLabel(item) + (item.kind === 'empty' ? '' : ', ' + action)}
                    disabled={item.kind === 'empty'} onClick={() => onSort(index)}>
                    <span>{item.name}{item.kind !== 'empty' && <Arrow size={13} aria-hidden="true" />}</span>
                    <small><Icon size={12} aria-hidden="true" />{columnKindLabel(item)}</small>
                  </button>
                </th>
              )
            })}
          </tr></thead>
          <tbody key={firstRow}>
            {rows.map(index => (
              <tr key={index}>
                <th scope="row">{formatNumber(index + 1)}</th>
                {visible.map(column => {
                  const value = dataset.rows[index][column]
                  return (
                    <td key={column} onPointerEnter={event => {
                        const cell = event.currentTarget
                        if (event.pointerType === 'mouse' && cell.scrollWidth > cell.clientWidth) {
                          timer.current = window.setTimeout(() => setAnchor(cell), 200)
                        }
                      }}
                      onPointerLeave={event => { if (event.pointerType === 'mouse') close() }}
                      onClick={event => {
                        const cell = event.currentTarget
                        if (cell.scrollWidth > cell.clientWidth) setAnchor(cell)
                      }} className={dataset.columns[column].kind === 'number' ? 'numeric' : undefined}>
                      {value.trim() ? value : <span className="missing-value" aria-label="Eksik değer">—</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && onClear && <div className="preview-empty">
          <FunnelX size={22} aria-hidden="true" />
          <strong>Bu filtreye uyan kayıt yok.</strong>
          <span>Farklı bir filtre koşulu deneyebilirsin.</span>
          <button type="button" className="secondary-button" onClick={onClear}>Filtreyi temizle</button>
        </div>}
      </div>
    </div>
  )
}
