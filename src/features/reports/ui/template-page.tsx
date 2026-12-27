import {
  Button,
  Checkbox,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ConfirmDialog,
  SelectField,
  TextareaField,
  TextField,
} from '@doscientos/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Image,
  List,
  Plus,
  Save,
  Table2,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'

import { access, accessContext } from '@/shared/lib/access'
import { apiRequest } from '@/shared/lib/client'
import { useSession } from '@/shared/lib/session'

import { templateQuery } from '../application/queries'
import { templateSchema, type Template } from '../domain/report'
import { ErrorNotice, LoadingPage, Saved } from './common'

export function TemplatePage() {
  const { email } = useSession()
  const query = useQuery(templateQuery(email ?? 'anonymous'))
  if (query.isPending) return <LoadingPage />
  if (query.error)
    return (
      <div className="page-stack">
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      </div>
    )
  return <TemplateEditor key={query.data.version} initial={query.data} />
}
function TemplateEditor({ initial }: { initial: Template }) {
  const { role } = useSession()
  const canEdit = access.can(accessContext(role), 'templates.edit')
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState<unknown>(null)
  const [removed, setRemoved] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: (template: Template) => apiRequest<Template>({ action: 'save-template', template }),
    onSuccess: async (template) => {
      setDraft(template)
      setSaved(true)
      await cache.invalidateQueries({ queryKey: ['workspace'] })
    },
  })
  function move(index: number, direction: number) {
    const sections = [...draft.sections]
    const target = index + direction
    if (target < 0 || target >= sections.length) return
    const first = sections[index]
    const second = sections[target]
    if (!first || !second) return
    sections[index] = second
    sections[target] = first
    setDraft({ ...draft, sections })
    setSaved(false)
  }
  function update(id: string, patch: Partial<Template['sections'][number]>) {
    setSaved(false)
    setDraft((s) => ({
      ...s,
      sections: s.sections.map((section) =>
        section.id === id ? { ...section, ...patch } : section,
      ),
    }))
  }
  function save() {
    const parsed = templateSchema.safeParse(draft)
    if (!parsed.success) {
      setError(new Error(parsed.error.issues[0]?.message))
      return
    }
    setError(null)
    mutation.mutate(parsed.data)
  }
  const layouts = [
    { id: 'text', label: 'Texto' },
    { id: 'illustrated', label: 'Texto e imágenes' },
    { id: 'table', label: 'Texto y tablas' },
  ]
  return (
    <main className="page-stack">
      <header className="page-heading">
        <div>
          <h1>Plantilla</h1>
          <p>
            {draft.sections.length} apartados · Versión {draft.version}
          </p>
        </div>
        <Button onPress={save} isDisabled={!canEdit} isPending={mutation.isPending}>
          <Save size={16} aria-hidden />
          Guardar nueva versión
        </Button>
      </header>
      <fieldset
        disabled={!canEdit || mutation.isPending}
        className="template-layout"
        aria-label="Configuración de plantilla"
      >
        <div>
          <section className="form-section template-basics">
            <TextField
              label="Nombre de la plantilla"
              value={draft.name}
              onChange={(name) => {
                setDraft({ ...draft, name })
                setSaved(false)
              }}
            />
            <TextareaField
              label="Descripción"
              value={draft.description}
              onChange={(description) => setDraft({ ...draft, description })}
              rows={2}
            />
            <p className="help-text">Los cambios se aplican solo a nuevos informes.</p>
          </section>
          {draft.sections.map((section, index) => (
            <Collapsible className="template-section" key={section.id} defaultOpen={index === 0}>
              <div className="template-section-header">
                <CollapsibleTrigger className="template-section-toggle">
                  <span className="section-index">{String(index + 1).padStart(2, '0')}</span>
                  <strong>{section.title}</strong>
                  <ChevronDown size={14} aria-hidden />
                </CollapsibleTrigger>
                <div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Subir ${section.title}`}
                    isDisabled={index === 0}
                    onPress={() => move(index, -1)}
                  >
                    <ArrowUp size={14} aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Bajar ${section.title}`}
                    isDisabled={index === draft.sections.length - 1}
                    onPress={() => move(index, 1)}
                  >
                    <ArrowDown size={14} aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Eliminar ${section.title}`}
                    isDisabled={draft.sections.length <= 1}
                    onPress={() => setRemoved(section.id)}
                  >
                    <Trash2 size={14} aria-hidden />
                  </Button>
                </div>
              </div>
              <CollapsibleContent className="template-section-fields">
                <TextField
                  label="Título del apartado"
                  value={section.title}
                  onChange={(title) => update(section.id, { title })}
                />
                <TextareaField
                  label="Instrucciones para la IA"
                  rows={4}
                  value={section.instructions}
                  onChange={(instructions) => update(section.id, { instructions })}
                />
                <div className="template-section-options">
                  <SelectField
                    label="Presentación prevista"
                    items={layouts}
                    getItemKey={(s) => s.id}
                    getItemLabel={(s) => s.label}
                    value={section.layout}
                    onChange={(value) =>
                      update(section.id, {
                        layout: String(value) as Template['sections'][number]['layout'],
                      })
                    }
                  />
                  <Checkbox
                    isSelected={section.required}
                    onChange={(required) => update(section.id, { required })}
                  >
                    Obligatorio antes de publicar
                  </Checkbox>
                </div>
              </CollapsibleContent>
            </Collapsible>
          ))}
          <Button
            variant="outline"
            className="add-section-button"
            onPress={() => {
              setSaved(false)
              setDraft({
                ...draft,
                sections: [
                  ...draft.sections,
                  {
                    id: `apartado-${crypto.randomUUID().slice(0, 8)}`,
                    title: 'Nuevo apartado',
                    instructions:
                      'Describe el contenido que debe recoger este apartado y las fuentes necesarias.',
                    layout: 'text',
                    required: true,
                  },
                ],
              })
            }}
            isDisabled={draft.sections.length >= 30}
          >
            <Plus size={16} aria-hidden />
            Añadir apartado
          </Button>
          {error || mutation.error ? <ErrorNotice error={error || mutation.error} /> : null}
          {saved && <Saved>Plantilla guardada. Los nuevos informes usarán esta versión.</Saved>}
        </div>
        <aside className="template-preview">
          <h2>Índice</h2>
          <ol>
            {draft.sections.map((section) => (
              <li key={section.id}>
                <span>{section.title}</span>
                <small
                  title={
                    section.layout === 'illustrated'
                      ? 'Texto e imágenes'
                      : section.layout === 'table'
                        ? 'Texto y tablas'
                        : 'Texto'
                  }
                >
                  {section.layout === 'illustrated' ? (
                    <Image size={14} aria-label="Texto e imágenes" />
                  ) : section.layout === 'table' ? (
                    <Table2 size={14} aria-label="Texto y tablas" />
                  ) : (
                    <List size={14} aria-label="Texto" />
                  )}
                </small>
              </li>
            ))}
          </ol>
        </aside>
      </fieldset>
      <ConfirmDialog
        open={removed !== null}
        onOpenChange={(open) => {
          if (!open) setRemoved(null)
        }}
        title="¿Eliminar este apartado de la plantilla?"
        description="Afectará a los informes creados con la próxima versión. Los informes existentes se conservarán."
        confirmLabel="Eliminar apartado"
        destructive
        onConfirm={() => {
          setDraft({ ...draft, sections: draft.sections.filter((s) => s.id !== removed) })
          setRemoved(null)
          setSaved(false)
        }}
      />
    </main>
  )
}
