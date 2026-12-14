import { parseCsv } from './csv'
import { currentProfileVersion, profileData } from './profile'
import type { Dataset } from './types'

export type AnalysisRequest = { type: 'upload'; file: File } | { type: 'refresh'; dataset: Dataset }
export type AnalysisResult = { dataset: Dataset } | { error: string }

self.onmessage = async ({ data }: MessageEvent<AnalysisRequest>) => {
  try {
    if (data.type === 'refresh') {
      const { dataset } = data
      const profile = profileData(dataset.columns.map(({ name }) => name), dataset.rows, dataset.delimiter !== ',')
      self.postMessage({ dataset: { ...dataset, ...profile, profileVersion: currentProfileVersion } } satisfies AnalysisResult)
      return
    }
    const { file } = data
    const bytes = await file.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    const id = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    let text: string
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch {
      text = new TextDecoder('windows-1254').decode(bytes)
    }
    self.postMessage({ dataset: parseCsv(text, id, file.name) } satisfies AnalysisResult)
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'CSV okunamadı.' })
  }
}
