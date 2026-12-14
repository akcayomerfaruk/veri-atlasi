import { useLayoutEffect, useRef } from 'react'
import { ChartNoAxesColumn, Columns3, FileSpreadsheet, LayoutGrid, NotebookPen, ListChecks } from 'lucide-react'
import type { Dataset } from '../data/types'

export const sections = {
  overview: { title: 'Genel bakış', icon: LayoutGrid },
  columns: { title: 'Sütunlar', icon: Columns3 },
  quality: { title: 'Veri bulguları', icon: ListChecks },
  notes: { title: 'Notlar', icon: NotebookPen },
} as const

export type Section = keyof typeof sections
const sectionKeys = Object.keys(sections) as Section[]

interface Props {
  section: Section
  dataset: Pick<Dataset, 'name' | 'isDemo'>
  busy: boolean
  onNavigate: (section: Section) => void
  onShowDatasets: () => void
}

export function WorkspaceHeader({ section, dataset, busy, onNavigate, onShowDatasets }: Props) {
  const navigation = useRef<HTMLElement>(null)
  const indicator = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const nav = navigation.current
    const pill = indicator.current
    const active = nav?.querySelector<HTMLButtonElement>('button[aria-current="page"]')
    if (!nav || !pill || !active) return

    const measure = () => {
      const bounds = active.getBoundingClientRect()
      const left = bounds.left - nav.getBoundingClientRect().left - nav.clientLeft
      pill.style.width = `${bounds.width}px`
      pill.style.transform = `translateX(${left}px)`
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(nav)
    nav.querySelectorAll('button').forEach((button) => observer.observe(button))
    return () => observer.disconnect()
  }, [section])

  return (
    <header className="workspace-header">
      <div className="workspace-bar">
        <div className="brand">
          <span className="brand-symbol"><ChartNoAxesColumn size={22} strokeWidth={2.35} aria-hidden="true" /></span>
          <strong>Veri Atlası</strong>
        </div>
        <nav className="navigation" aria-label="Çalışma alanı" ref={navigation}>
          <span className="navigation-indicator" ref={indicator} aria-hidden="true" />
          {sectionKeys.map((key) => {
            const { title, icon: Icon } = sections[key]
            return (
              <button key={key} type="button" aria-current={key === section ? 'page' : undefined}
                onClick={() => onNavigate(key)}>
                <Icon size={16} aria-hidden="true" /><span>{title}</span>
              </button>
            )
          })}
        </nav>
        <div className="workspace-actions">
          <button type="button" className="active-file" aria-label={`Veri setleri, etkin dosya ${dataset.name}`}
            aria-haspopup="dialog" disabled={busy} onClick={onShowDatasets}>
            <span className="file-symbol"><FileSpreadsheet size={17} aria-hidden="true" /></span>
            <span className="active-file-details">
              <small>Veri setleri</small>
              <strong translate="no">{dataset.name}</strong>
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
