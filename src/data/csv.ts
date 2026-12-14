import Papa from 'papaparse'
import { currentProfileVersion, profileData } from './profile'
import type { Dataset } from './types'

export function parseCsv(text: string, id: string, name: string, isDemo = false): Dataset {
  let { data, errors, meta } = Papa.parse<string[]>(text, {
    skipEmptyLines: true,
    delimitersToGuess: [',', ';', '\t'],
  })
  let delimiter = meta.delimiter
  if (!errors.some(({ code }) => code !== 'UndetectableDelimiter') &&
      errors.some(({ code }) => code === 'UndetectableDelimiter')) {
    const fallbackDelimiter = text.includes('\x1f') ? '\x00' : '\x1f'
    const single = Papa.parse<string[]>(text, { skipEmptyLines: true, delimiter: fallbackDelimiter })
    data = single.data
    errors = single.errors
    delimiter = ''
  }
  const error = errors.find(({ code }) => code !== 'UndetectableDelimiter')
  if (error) throw new Error('CSV okunamadı. Dosyadaki tırnakları ve ayırıcıları kontrol et.')

  const [header, ...sourceRows] = data
  if (!header?.some((value) => value.trim()) || !sourceRows.length) {
    throw new Error('CSV’de başlık satırı ve en az bir veri satırı bulunmalı.')
  }

  const usedNames = new Set<string>()
  const names = header.map((value, index) => {
    const baseName = value.trim() || `Sütun ${index + 1}`
    let name = baseName
    let suffix = 2
    while (usedNames.has(name)) name = `${baseName} (${suffix++})`
    usedNames.add(name)
    return name
  })
  const rows = sourceRows.map((row, index) => {
    if (row.length > names.length) {
      throw new Error(`${index + 1}. veri satırı başlıktan daha fazla alan içeriyor. Ayırıcıyı ve tırnakları kontrol et.`)
    }
    return names.map((_, column) => row[column] ?? '')
  })

  return {
    profileVersion: currentProfileVersion,
    id,
    name,
    isDemo,
    delimiter,
    rows,
    ...profileData(names, rows, delimiter !== ','),
  }
}
