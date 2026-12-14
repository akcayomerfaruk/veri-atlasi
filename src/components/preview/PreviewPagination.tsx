import { pageItems } from '../../data/pagination'
import { PageJump } from './PageJump'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatNumber } from '../../data/format'
import { SelectBox } from '../SelectBox'

const sizes = [10, 25, 50, 100].map(value => ({ value, label: String(value) }))

interface Props {
  total: number
  page: number
  size: number
  onPage: (page: number) => void
  onSize: (size: number) => void
}

export function PreviewPagination({ total, page, size, onPage, onSize }: Props) {
  const pages = Math.ceil(total / size)
  return (
    <footer className="preview-footer">
      <div className="preview-size">Sayfa başına
        <SelectBox placement="top" label="Sayfa başına" value={size} options={sizes} searchable={false} onChange={onSize} />
        <span className="preview-range" aria-live="polite">{total ? formatNumber(page * size + 1) + '–' + formatNumber(Math.min(total, (page + 1) * size)) : '0'} / {formatNumber(total)}</span>
      </div>
      <div className="pagination" role="group" aria-label="Önizleme sayfaları">
        <button type="button" aria-label="Önceki satırlar" disabled={!page} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button>
        {pageItems(page, pages).map((index, slot) => index === 'gap' ? (
          <PageJump key={'gap-' + slot} pages={pages} onPage={onPage} />
        ) : (
          <button type="button" key={index} aria-label={'Sayfa ' + (index + 1)}
            aria-current={page === index ? 'page' : undefined} onClick={() => onPage(index)}>{formatNumber(index + 1)}</button>
        ))}
        <button type="button" aria-label="Sonraki satırlar" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button>
      </div>
    </footer>
  )
}
