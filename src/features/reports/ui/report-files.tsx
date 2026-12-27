import {
  Button,
  Checkbox,
  FileDropzone,
  SelectField,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextareaField,
} from '@doscientos/ui'
import { FileText, Image, Sparkles, Upload } from 'lucide-react'
import { useState } from 'react'

import { authorizationHeaders, checkedResponse } from '@/shared/lib/client'

import type { Attachment, Report } from '../domain/report'
import { ErrorNotice, Saved } from './common'
import { ImageStudio } from './image-studio'

export function ReportFiles({
  report,
  assetUrls,
  onSaved,
  onUpdate,
  disabled,
}: {
  report: Report
  assetUrls: Record<string, string>
  onSaved: () => Promise<void>
  onUpdate: (attachment: Attachment) => Promise<void>
  disabled: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [message, setMessage] = useState('')
  const [mode, setMode] = useState('upload')
  const [baseImageId, setBaseImageId] = useState<string | null>(null)
  async function upload(files: readonly File[], asBase = false) {
    setBusy(true)
    setError(null)
    setMessage('')
    let version = report.version
    try {
      for (const file of files) {
        const form = new FormData()
        form.set('reportId', report.id)
        form.set('version', String(version))
        form.set('file', file)
        const response = await checkedResponse(
          await fetch('/api/upload', {
            method: 'POST',
            headers: await authorizationHeaders(),
            body: form,
          }),
        )
        const saved = (await response.json()) as Report
        version = saved.version
        if (asBase) setBaseImageId(saved.attachments.at(-1)?.id ?? null)
      }
      await onSaved()
      setMessage(`${files.length} ${files.length === 1 ? 'archivo añadido' : 'archivos añadidos'}`)
    } catch (failure) {
      setError(failure)
      await onSaved()
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="files-panel">
      <Tabs selectedKey={mode} onSelectionChange={(key) => setMode(String(key))}>
        <TabsList aria-label="Añadir imágenes y documentos">
          <TabsTrigger id="upload">
            <Upload size={15} aria-hidden />
            Subir archivos
          </TabsTrigger>
          <TabsTrigger id="generate">
            <Sparkles size={15} aria-hidden />
            Generar imagen
          </TabsTrigger>
        </TabsList>
        <TabsContent id="upload">
          <FileDropzone
            onFiles={(files) => void upload(files)}
            accept="application/pdf,image/jpeg,image/png,image/webp,text/plain,text/csv"
            multiple
            isDisabled={busy || disabled}
            label={busy ? 'Subiendo archivos…' : 'Arrastra los archivos de la obra'}
            description="PDF, JPG, PNG, WebP, TXT o CSV · Hasta 20 MB por archivo"
          />
        </TabsContent>
        <TabsContent id="generate">
          <ImageStudio
            report={report}
            assetUrls={assetUrls}
            disabled={disabled || busy}
            baseImageId={baseImageId}
            onBaseChange={setBaseImageId}
            onUploadPhoto={(files) => void upload(files, true)}
            onSaved={onSaved}
          />
        </TabsContent>
      </Tabs>
      {error ? <ErrorNotice error={error} /> : null}
      {message && <Saved>{message}</Saved>}
      {report.attachments.length > 0 && (
        <div className="file-list">
          {report.attachments.map((file) => (
            <FileItem
              key={`${file.id}-${report.version}`}
              file={file}
              report={report}
              url={assetUrls[file.id]}
              onUpdate={onUpdate}
              disabled={disabled || busy}
              onUseAsBase={() => {
                setBaseImageId(file.id)
                setMode('generate')
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
function FileItem({
  file,
  report,
  url,
  onUpdate,
  disabled,
  onUseAsBase,
}: {
  file: Attachment
  report: Report
  url: string | undefined
  onUpdate: (file: Attachment) => Promise<void>
  disabled: boolean
  onUseAsBase: () => void
}) {
  const [draft, setDraft] = useState(file)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const change = (patch: Partial<Attachment>) => {
    setDraft((d) => ({ ...d, ...patch }))
    setDirty(true)
  }
  const sections = [{ id: '', title: 'Sin asignar' }, ...report.template.sections]
  const purposes = [
    { id: 'photo', label: 'Fotografía' },
    { id: 'drawing', label: 'Plano o dibujo' },
    { id: 'calculation', label: 'Resultado de cálculo' },
    { id: 'reference', label: 'Documento de referencia' },
  ]
  return (
    <article className="file-item">
      <div className="file-preview">
        {file.mime.startsWith('image/') && url ? (
          <img src={url} alt={file.caption || file.name} loading="lazy" />
        ) : (
          <FileText size={30} aria-hidden />
        )}
      </div>
      <div className="file-fields">
        <div className="file-title">
          <strong>{file.name}</strong>
          {file.origin === 'ai' && (
            <span className="ai-image-badge">
              <Sparkles size={11} aria-hidden />
              IA
            </span>
          )}
          <span>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
          {url && (
            <a href={url} target="_blank" rel="noreferrer">
              Abrir
            </a>
          )}
        </div>
        {file.mime.startsWith('image/') && (
          <Button variant="ghost" size="sm" onPress={onUseAsBase} isDisabled={disabled}>
            <Sparkles size={13} aria-hidden />
            Usar como base
          </Button>
        )}
        <div className="form-grid">
          <SelectField
            label="Apartado"
            items={sections}
            getItemKey={(s) => s.id || 'unassigned'}
            getItemLabel={(s) => s.title}
            value={draft.sectionId || 'unassigned'}
            onChange={(value) =>
              change({ sectionId: String(value) === 'unassigned' ? '' : String(value) })
            }
          />
          <SelectField
            label="Tipo de fuente"
            items={purposes}
            getItemKey={(s) => s.id}
            getItemLabel={(s) => s.label}
            value={draft.purpose}
            onChange={(value) => change({ purpose: String(value) as Attachment['purpose'] })}
          />
        </div>
        <TextareaField
          label={file.mime.startsWith('image/') ? 'Pie de foto' : 'Descripción del documento'}
          value={draft.caption}
          onChange={(caption) => change({ caption })}
          rows={2}
        />
        <div className="file-controls">
          <Checkbox
            isSelected={draft.includeInPublication}
            onChange={(includeInPublication) => change({ includeInPublication })}
          >
            {file.mime.startsWith('image/') ? (
              <>
                <Image size={14} aria-hidden /> Mostrar en el informe publicado
              </>
            ) : (
              'Adjuntar al informe publicado'
            )}
          </Checkbox>
          <Button
            size="sm"
            variant="outline"
            isDisabled={!dirty || disabled}
            isPending={busy}
            onPress={() =>
              void (async () => {
                setBusy(true)
                setError(null)
                try {
                  await onUpdate(draft)
                } catch (failure) {
                  setError(failure)
                } finally {
                  setBusy(false)
                }
              })()
            }
          >
            Guardar archivo
          </Button>
        </div>
        {error ? <ErrorNotice error={error} /> : null}
      </div>
    </article>
  )
}
