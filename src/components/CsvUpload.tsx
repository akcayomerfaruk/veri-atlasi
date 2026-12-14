import { useEffect, useRef, useState, type DragEvent } from 'react'
import { FileUp, LoaderCircle, Upload } from 'lucide-react'
import { Dialog } from './Dialog'

interface Props {
  busy: boolean
  onUpload: (file: File) => Promise<string | null>
}

const maxFileSizeMb = 15

export function CsvUpload({ busy, onUpload }: Props) {
  const [open, setOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const working = useRef(false)
  const locked = busy || Boolean(fileName)

  useEffect(() => {
    if (!open) return
    function preventFileNavigation(event: globalThis.DragEvent) {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', preventFileNavigation)
    window.addEventListener('drop', preventFileNavigation)
    return () => {
      window.removeEventListener('dragover', preventFileNavigation)
      window.removeEventListener('drop', preventFileNavigation)
    }
  }, [open])

  function close() {
    setOpen(false)
    setDragging(false)
    setError('')
  }

  async function submitFiles(files: File[]) {
    if (locked || working.current || !files.length) return
    if (files.length > 1 || !/\.csv$/i.test(files[0].name)) {
      setError('Tek bir .csv dosyası seç.')
      return
    }
    const [file] = files
    if (file.size > maxFileSizeMb * 1024 * 1024) {
      setError(`${maxFileSizeMb} MB veya daha küçük bir CSV dosyası seç.`)
      return
    }

    working.current = true
    setError('')
    setFileName(file.name)
    const failure = await onUpload(file).catch(() => 'CSV okunamadı. Yeniden dene.')
    working.current = false
    setFileName('')
    if (failure) setError(failure)
    else close()
  }

  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    setDragging(false)
    void submitFiles(Array.from(event.dataTransfer.files))
  }

  return (
    <div className="upload">
      <button className="primary-button" type="button" aria-haspopup="dialog" disabled={busy} onClick={() => setOpen(true)}>
        <Upload size={17} aria-hidden="true" />
        {busy ? 'Açılıyor…' : 'CSV yükle'}
      </button>
      {open ? (
        <Dialog title="CSV yükle" className="upload-dialog" busy={locked} onDismiss={close}>
          <div className="dialog-body upload-body">
            <input ref={input} type="file" name="csv" accept=".csv,text/csv" aria-label="CSV dosyası" hidden
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? [])
                event.currentTarget.value = ''
                void submitFiles(files)
              }} />
            <button type="button" className="upload-dropzone" data-dragging={dragging} disabled={locked}
              aria-label="Bilgisayardan CSV dosyası seç" onClick={() => input.current?.click()}
              onDragEnter={(event) => {
                if (event.dataTransfer.types.includes('Files')) setDragging(true)
              }}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes('Files')) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'copy'
              }}
              onDragLeave={() => setDragging(false)} onDrop={drop}>
              <span className="upload-symbol">
                {fileName ? <LoaderCircle size={23} className="upload-spinner" aria-hidden="true" /> : <FileUp size={23} aria-hidden="true" />}
              </span>
              <strong>{fileName || (dragging ? 'Dosyayı bırak' : 'CSV dosyanı buraya sürükle')}</strong>
              {fileName ? null : <span className="upload-choose">Dosya seç</span>}
            </button>
            <p className="upload-caption" role="status">{fileName ? 'CSV analiz ediliyor…' : `En fazla ${maxFileSizeMb} MB`}</p>
            {error ? <p className="upload-error" role="alert">{error}</p> : null}
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}
