import { dateKey } from './columnTypes'
import { foldSearch } from './format'
import { parseNumericValue } from './profile'
import type { ColumnKind, Dataset } from './types'

const labels = {
  equal: 'Eşittir', different: 'Eşit değildir', greater: 'Büyüktür', less: 'Küçüktür',
  min: 'Büyük veya eşit', max: 'Küçük veya eşit', between: 'Arasında',
  contains: 'İçeriyor', excludes: 'İçermiyor', starts: 'İle başlıyor', ends: 'İle bitiyor',
  oneOf: 'Seçilenlerden biri', noneOf: 'Seçilenler hariç', missing: 'Boş', present: 'Dolu',
}
export type Operator = keyof typeof labels
export interface Rule {
  column: number
  operator: Operator
  value: string
  end: string
  values: string[]
}
export interface Filters { mode: 'all' | 'any'; rules: Rule[] }

export function newRule(dataset: Dataset, column = 0): Rule {
  return { column, operator: dataset.columns[column].kind === 'empty' ? 'missing' : 'equal', value: '', end: '', values: [] }
}

export function operators(kind: ColumnKind): Operator[] {
  if (kind === 'empty') return ['missing', 'present']
  const result: Operator[] = ['equal', 'different']
  if (kind === 'date' || kind === 'number') result.push('greater', 'less', 'min', 'max', 'between')
  else if (kind === 'category') result.push('oneOf', 'noneOf')
  else {
    result.push('contains', 'excludes', 'starts', 'ends')
  }
  return [...result, 'missing', 'present']
}

export function operatorLabel(kind: ColumnKind, op: Operator) {
  if (kind === 'date') {
    const dates: Partial<Record<Operator, string>> = {
      equal: 'Bu tarihte', different: 'Bu tarih dışında', greater: 'Sonrasında', less: 'Öncesinde',
      min: 'Bu tarih ve sonrası', max: 'Bu tarih ve öncesi', between: 'Tarih aralığında',
    }
    return dates[op] ?? labels[op]
  }
  return labels[op]
}

export function ruleValue(rule: Rule) {
  if (rule.values.length) return rule.values.join(', ')
  return [rule.value, rule.end].filter(Boolean).join(' – ')
}

function comparable(kind: ColumnKind, text: string, comma: boolean) {
  return kind === 'date' ? dateKey(text) : kind === 'number' ? parseNumericValue(text, comma) : text
}

export function validate(dataset: Dataset, rule: Rule) {
  const { column, operator, value, end, values } = rule
  const kind = dataset.columns[column].kind
  if (operator === 'missing' || operator === 'present') return ''
  if (operator === 'oneOf' || operator === 'noneOf') return values.length ? '' : 'En az bir değer seç.'
  const first = comparable(kind, value.trim(), true)
  if (!value.trim() || first == null) {
    if (kind === 'date') return operator === 'between' ? 'Geçerli bir başlangıç tarihi seç.' : 'Tarih seç veya gg.aa.yyyy biçiminde gir.'
    if (kind === 'number') return operator === 'between' ? 'Alt sınır için bir sayı gir.' : 'Karşılaştırmak için bir sayı gir.'
    return operator === 'equal' || operator === 'different' ? 'Listeden bir değer seç.' : 'Aranacak metni gir.'
  }
  if (operator === 'between') {
    const last = comparable(kind, end.trim(), true)
    if (!end.trim() || last == null) return kind === 'date' ? 'Geçerli bir bitiş tarihi seç.' : 'Üst sınır için bir sayı gir.'
    if (first > last) return kind === 'date' ? 'Bitiş tarihi başlangıçtan önce olamaz.' : 'Üst sınır alt sınırdan küçük olamaz.'
  }
  return ''
}

function predicate(dataset: Dataset, rule: Rule) {
  const { column, operator, values } = rule
  const kind = dataset.columns[column].kind
  const first = comparable(kind, rule.value.trim(), true)
  const last = comparable(kind, rule.end.trim(), true)
  const needle = foldSearch(rule.value.trim())
  const selected = new Set(values)
  return (row: string[]) => {
    const text = row[column].trim()
    if (operator === 'missing') return !text
    if (!text) return false
    if (operator === 'present') return true
    if (operator === 'oneOf') return selected.has(text)
    if (operator === 'noneOf') return !selected.has(text)
    const cell = comparable(kind, text, dataset.delimiter !== ',')
    if (cell == null || first == null) return false
    switch (operator) {
      case 'equal': return cell === first
      case 'different': return cell !== first
      case 'greater': return cell > first
      case 'less': return cell < first
      case 'min': return cell >= first
      case 'max': return cell <= first
      case 'between': return last != null && cell >= first && cell <= last
      case 'contains': return foldSearch(text).includes(needle)
      case 'excludes': return !foldSearch(text).includes(needle)
      case 'starts': return foldSearch(text).startsWith(needle)
      case 'ends': return foldSearch(text).endsWith(needle)
    }
  }
}

export function getMatches(dataset: Dataset, filter: Filters | null) {
  if (!filter?.rules.length) return null
  const tests = filter.rules.map(rule => predicate(dataset, rule))
  const matches: number[] = []
  dataset.rows.forEach((row, index) => {
    if (filter.mode === 'all' ? tests.every(test => test(row)) : tests.some(test => test(row))) matches.push(index)
  })
  return matches
}
