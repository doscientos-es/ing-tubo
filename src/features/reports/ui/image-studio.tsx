import {
  Button,
  Checkbox,
  FileDropzone,
  SegmentedControl,
  SegmentedControlItem,
  SelectField,
  TextareaField,
} from '@doscientos/ui'
import { useMutation } from '@tanstack/react-query'
import { FileText, Image, Sparkles } from 'lucide-react'
import { useState } from 'react'

import { apiRequest } from '@/shared/lib/client'
import { useSession } from '@/shared/lib/session'

import type { ImageRequest, Report } from '../domain/report'
import { ErrorNotice } from './common'

export function ImageStudio({
  report,
  assetUrls,
  disabled,
  baseImageId,
  onBaseChange,
  onUploadPhoto,
  onSaved,
}: {
  report: Report
  assetUrls: Record<string, string>
  disabled: boolean
  baseImageId: string | null
  onBaseChange: (id: string | null) => void
  onUploadPhoto: (files: readonly File[]) => void
  onSaved: () => Promise<void>
}) {
  const { config } = useSession()
  const [prompt, setPrompt] = useState('')
  const [references, setReferences] = useState<string[] | null>(null)
  const [aspect, setAspect] = useState<ImageRequest['aspect']>('landscape')
  const [sectionId, setSectionId] = useState(
    report.template.sections.find((s) => s.layout === 'illustrated')?.id ??
      report.template.sections[0]?.id ??
      '',
  )
  const sources =
    references ??
    report.attachments
      .filter((a) => a.mime === 'application/pdf' || a.purpose === 'drawing')
      .slice(0, 8)
      .map((a) => a.id)
  const imageFiles = report.attachments.filter((a) => a.mime.startsWith('image/'))
  const generate = useMutation({
    mutationFn: () =>
      apiRequest({
        action: 'generate-image',
        id: report.id,
        version: report.version,
        image: {
          prompt,
          baseImageId,
          sourceIds: sources.filter((id) => report.attachments.some((a) => a.id === id)),
          sectionId,
          aspect,
        },
      }),
    onSuccess: onSaved,
  })
  const busy = disabled || generate.isPending
  return (
    <form
      className="image-studio"
      onSubmit={(event) => {
        event.preventDefault()
        generate.mutate()
      }}
    >
      <div className="image-studio-grid">
        <div className="image-studio-inputs">
          <SelectField
            label="Foto base"
            items={[{ id: 'none', name: 'Sin foto base' }, ...imageFiles]}
            getItemKey={(file) => file.id}
            getItemLabel={(file) => file.name}
            value={baseImageId ?? 'none'}
            onChange={(value) => onBaseChange(String(value) === 'none' ? null : String(value))}
            isDisabled={busy}
          />
          {baseImageId && assetUrls[baseImageId] && (
            <img
              className="base-image-preview"
              src={assetUrls[baseImageId]}
              alt="Foto de la ubicación que se utilizará como base"
            />
          )}
          <FileDropzone
            label="Añadir foto base"
            accept="image/jpeg,image/png,image/webp"
            onFiles={onUploadPhoto}
            isDisabled={busy}
          />
          <TextareaField
            label="Indicaciones (opcional)"
            placeholder="Ej. Mantén esta vista de la fachada y coloca el andamio siguiendo las medidas del plano…"
            value={prompt}
            onChange={setPrompt}
            maxLength={3000}
            rows={3}
            disabled={busy}
          />
          {report.attachments.some((a) => a.id !== baseImageId) && (
            <fieldset className="image-references" disabled={busy}>
              <legend>
                Planos y referencias <span>{sources.length}/8</span>
              </legend>
              {report.attachments
                .filter((a) => a.id !== baseImageId)
                .map((file) => (
                  <Checkbox
                    key={file.id}
                    isSelected={sources.includes(file.id)}
                    isDisabled={!sources.includes(file.id) && sources.length >= 8}
                    onChange={(checked) =>
                      setReferences(
                        checked ? [...sources, file.id] : sources.filter((id) => id !== file.id),
                      )
                    }
                  >
                    {file.mime.startsWith('image/') ? (
                      <Image size={14} aria-hidden />
                    ) : (
                      <FileText size={14} aria-hidden />
                    )}
                    <span>{file.name}</span>
                  </Checkbox>
                ))}
            </fieldset>
          )}
          <div className="image-studio-options">
            <SelectField
              label="Apartado"
              items={report.template.sections}
              getItemKey={(s) => s.id}
              getItemLabel={(s) => s.title}
              value={sectionId}
              onChange={(value) => setSectionId(String(value))}
              isDisabled={busy}
            />
            <SegmentedControl
              aria-label="Formato de imagen"
              value={aspect}
              onChange={(value) => setAspect(value as ImageRequest['aspect'])}
              isDisabled={busy}
            >
              <SegmentedControlItem value="landscape">Horizontal</SegmentedControlItem>
              <SegmentedControlItem value="portrait">Vertical</SegmentedControlItem>
              <SegmentedControlItem value="square">Cuadrada</SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>
        <aside className="image-context-preview" aria-label="Contexto de la imagen">
          <div className="image-scene" aria-hidden>
            <div className="scene-building">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="scene-scaffold">
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
          <strong>{report.details.title}</strong>
          <dl>
            <div>
              <dt>Ubicación</dt>
              <dd>{report.details.location}</dd>
            </div>
            <div>
              <dt>Sistema</dt>
              <dd>{report.details.scaffold || 'Sin indicar'}</dd>
            </div>
            <div>
              <dt>Altura / longitud</dt>
              <dd>
                {report.details.height || '—'} / {report.details.length || '—'}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
      {generate.error && <ErrorNotice error={generate.error} />}
      <div className="image-studio-footer">
        <span className="help-text">Visualización con IA · Revisa antes de compartir</span>
        <Button
          type="submit"
          isPending={generate.isPending}
          isDisabled={disabled || (!config?.imageAi && !config?.test)}
        >
          <Sparkles size={15} aria-hidden />
          Generar imagen
        </Button>
      </div>
    </form>
  )
}
