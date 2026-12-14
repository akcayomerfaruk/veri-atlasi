import AnalyzeWorker from './analysis.worker?worker'
import type { AnalysisRequest, AnalysisResult } from './analysis.worker'
import { currentProfileVersion } from './profile'
import { hasValidDatasetProfile, readDataset, saveDatasetProfile } from './storage'
import type { Dataset } from './types'

function analyze(request: AnalysisRequest): Promise<Dataset> {
  return new Promise((resolve, reject) => {
    const worker = new AnalyzeWorker()
    worker.onmessage = ({ data }: MessageEvent<AnalysisResult>) => {
      worker.terminate()
      if ('dataset' in data) resolve(data.dataset)
      else reject(new Error(data.error))
    }
    const fail = () => {
      worker.terminate()
      reject(new Error('CSV analizi başlatılamadı. Dosyayı yeniden açmayı dene.'))
    }
    worker.onerror = fail
    worker.onmessageerror = fail
    worker.postMessage(request)
  })
}

export function analyzeFile(file: File) {
  return analyze({ type: 'upload', file })
}

export async function loadAnalyzedDataset(id: string) {
  const stored = await readDataset(id)
  if (!stored) return undefined
  if ((stored.profileVersion ?? 0) >= currentProfileVersion && hasValidDatasetProfile(stored)) return stored
  const refreshed = await analyze({ type: 'refresh', dataset: stored })
  await saveDatasetProfile(refreshed).catch(() => {
    // Keep the corrected in-memory profile available if the browser cannot cache it yet.
  })
  return refreshed
}
