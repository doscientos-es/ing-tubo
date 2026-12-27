import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  FieldSet,
  FieldLegend,
  FormErrorSummary,
  TextareaField,
  TextField,
  UnsavedChangesGuard,
} from '@doscientos/ui'
import { ArrowRight, ChevronDown, FileText, LockKeyhole } from 'lucide-react'
import { useState } from 'react'

import { detailsSchema, type ReportDetails } from '../domain/report'
import { ErrorNotice } from './common'

export const blankDetails: ReportDetails = {
  title: '',
  reference: '',
  client: '',
  location: '',
  description: '',
  scaffold: 'Andamio multidireccional',
  height: '',
  length: '',
  observations: '',
  technician: '',
}
export function DetailsForm({
  initial,
  onSave,
  pending,
  label = 'Guardar datos',
  error,
  creating = false,
}: {
  initial: ReportDetails
  onSave: (details: ReportDetails) => void
  pending: boolean
  label?: string
  error?: unknown
  creating?: boolean
}) {
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [attempt, setAttempt] = useState(0)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const update = (key: keyof ReportDetails) => (value: string) => {
    setDraft((s) => ({ ...s, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
  }
  function submit() {
    const result = detailsSchema.safeParse(draft)
    if (!result.success) {
      setAttempt((n) => n + 1)
      setErrors(Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message])))
      return
    }
    setErrors({})
    onSave(result.data)
  }
  return (
    <form
      className={`details-form ${creating ? 'details-form-create' : ''}`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <UnsavedChangesGuard dirty={dirty && !pending} />
      <FormErrorSummary
        issues={Object.entries(errors)
          .filter(([, message]) => message)
          .map(([field, message]) => ({ id: `details-${field}`, message }))}
        attempt={attempt}
      />
      <div className="details-layout">
        <div className="details-fields">
          <FieldSet className="form-section" disabled={pending}>
            <FieldLegend>Datos de la obra</FieldLegend>
            <div className="form-grid">
              <TextField
                label="Nombre de la obra"
                placeholder="Ej. Rehabilitación de fachada"
                id="details-title"
                value={draft.title}
                onChange={update('title')}
                errorMessage={errors.title}
                required
                className="span-two"
              />
              <TextField
                label="Referencia"
                placeholder="IT-2027-001"
                id="details-reference"
                value={draft.reference}
                onChange={update('reference')}
                errorMessage={errors.reference}
                required
              />
              <TextField
                label="Cliente / titular"
                placeholder="Nombre o razón social"
                id="details-client"
                value={draft.client}
                onChange={update('client')}
                errorMessage={errors.client}
                required
              />
              <TextField
                label="Emplazamiento"
                placeholder="Dirección y municipio"
                id="details-location"
                value={draft.location}
                onChange={update('location')}
                errorMessage={errors.location}
                required
                className="span-two"
              />
            </div>
          </FieldSet>
          <FieldSet className="form-section" disabled={pending}>
            <FieldLegend className="sr-only">Intervención</FieldLegend>
            <TextareaField
              label="Descripción de la intervención"
              placeholder="Describe el trabajo, el uso del andamio y las particularidades de la obra…"
              description="Base para la redacción con IA."
              id="details-description"
              value={draft.description}
              onChange={update('description')}
              errorMessage={errors.description}
              rows={4}
              required
            />
          </FieldSet>
          <Collapsible defaultOpen={!creating} className="optional-fields">
            <CollapsibleTrigger className="optional-trigger">
              <span>
                Datos técnicos y revisión<small>Opcional</small>
              </span>
              <ChevronDown size={16} aria-hidden />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <FieldSet className="form-section" disabled={pending}>
                <FieldLegend className="sr-only">Información técnica y revisión</FieldLegend>
                <div className="form-grid">
                  <TextField
                    label="Sistema de andamio"
                    id="details-scaffold"
                    value={draft.scaffold}
                    onChange={update('scaffold')}
                    className="span-two"
                  />
                  <TextField
                    label="Altura indicada"
                    placeholder="Ej. 18 m"
                    id="details-height"
                    value={draft.height}
                    onChange={update('height')}
                  />
                  <TextField
                    label="Longitud indicada"
                    placeholder="Ej. 24 m"
                    id="details-length"
                    value={draft.length}
                    onChange={update('length')}
                  />
                  <TextField
                    label="Técnico responsable"
                    placeholder="Nombre del profesional"
                    description="Necesario antes de publicar."
                    id="details-technician"
                    value={draft.technician}
                    onChange={update('technician')}
                    className="span-two"
                  />
                  <TextareaField
                    label="Observaciones"
                    placeholder="Particularidades o límites que deben quedar recogidos"
                    id="details-observations"
                    value={draft.observations}
                    onChange={update('observations')}
                    rows={3}
                    className="span-two"
                  />
                </div>
              </FieldSet>
            </CollapsibleContent>
          </Collapsible>
          {error ? <ErrorNotice error={error} /> : null}
          <div className="form-actions">
            <span className="form-save-note">
              <LockKeyhole size={13} aria-hidden />
              Borrador privado
            </span>
            <Button type="submit" isPending={pending} pendingLabel="Guardando…">
              {label}
              <ArrowRight size={15} aria-hidden />
            </Button>
          </div>
        </div>
        {creating && (
          <aside className="draft-summary" aria-label="Vista previa del expediente">
            <div className="draft-summary-heading">
              <FileText size={16} aria-hidden />
              <h2>Vista previa</h2>
            </div>
            <div className="draft-cover">
              <span className="draft-cover-brand">ING—TUBO</span>
              <div className="draft-cover-rule" />
              <span className="draft-cover-reference">
                {draft.reference || 'Referencia de obra'}
              </span>
              <h3>{draft.title || 'Nombre de la obra'}</h3>
              <dl>
                <div>
                  <dt>Cliente</dt>
                  <dd>{draft.client || 'Por completar'}</dd>
                </div>
                <div>
                  <dt>Emplazamiento</dt>
                  <dd>{draft.location || 'Por completar'}</dd>
                </div>
              </dl>
            </div>
          </aside>
        )}
      </div>
    </form>
  )
}
