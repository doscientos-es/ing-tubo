import {
  Button,
  Checkbox,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ConfirmDialog,
  TextareaField,
  UnsavedChangesGuard,
} from '@doscientos/ui'
import { Check, ChevronDown, Plus, Save, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'

import type { ReportSection, Template } from '../domain/report'

type Definition = Template['sections'][number]
export function SectionEditor({
  section,
  definition,
  onSave,
  onGenerate,
  pending,
  ai,
}: {
  section: ReportSection | undefined
  definition: Definition
  onSave: (section: ReportSection) => Promise<unknown>
  onGenerate: () => void
  pending: boolean
  ai: boolean
}) {
  const [draft, setDraft] = useState<ReportSection>(() =>
    section
      ? structuredClone(section)
      : {
          id: definition.id,
          title: definition.title,
          blocks: [{ type: 'paragraph', text: '' }],
          sourceIds: [],
          warnings: [],
          reviewed: false,
          origin: 'manual',
        },
  )
  const [confirm, setConfirm] = useState(false)
  const [dirty, setDirty] = useState(false)
  const change = (patch: Partial<ReportSection>) => {
    setDirty(true)
    setDraft((s) => ({ ...s, ...patch }))
  }
  const review = (reviewed: boolean) => {
    setDirty(true)
    setDraft((s) => ({ ...s, reviewed }))
  }
  return (
    <section className="section-editor">
      <UnsavedChangesGuard dirty={dirty && !pending} />
      <header>
        <div>
          <h2>{definition.title}</h2>
        </div>
        <Button
          variant="outline"
          size="sm"
          isDisabled={!ai || pending}
          onPress={() => setConfirm(true)}
        >
          <Sparkles size={14} aria-hidden />
          {section ? 'Regenerar' : 'Generar apartado'}
        </Button>
      </header>
      <Collapsible className="section-criteria">
        <CollapsibleTrigger>
          Criterios de redacción <ChevronDown size={13} aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p>{definition.instructions}</p>
        </CollapsibleContent>
      </Collapsible>
      {draft.warnings.length > 0 && (
        <div className="notice">
          <div>
            <strong>Información pendiente</strong>
            {draft.warnings.map((warning, index) => (
              <div className="warning-row" key={`${index}-${warning}`}>
                <p>{warning}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() =>
                    change({
                      warnings: draft.warnings.filter((_, i) => i !== index),
                      reviewed: false,
                    })
                  }
                >
                  Marcar resuelto
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="editor-blocks">
        {draft.blocks.map((block, index) => (
          <div className="editable-block" key={index}>
            <div className="block-label">
              <span>
                {block.type === 'paragraph' ? 'Párrafo' : block.type === 'list' ? 'Lista' : 'Tabla'}{' '}
                {index + 1}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Eliminar bloque ${index + 1}`}
                onPress={() =>
                  change({ blocks: draft.blocks.filter((_, i) => i !== index), reviewed: false })
                }
              >
                <Trash2 size={14} aria-hidden />
              </Button>
            </div>
            {block.type === 'paragraph' ? (
              <TextareaField
                label={`Texto del bloque ${index + 1}`}
                rows={7}
                value={block.text}
                onChange={(text) =>
                  change({
                    blocks: draft.blocks.map((b, i) =>
                      i === index ? { type: 'paragraph', text } : b,
                    ),
                    reviewed: false,
                    origin: 'manual',
                  })
                }
              />
            ) : block.type === 'list' ? (
              <TextareaField
                label="Un elemento por línea"
                rows={5}
                value={block.items.join('\n')}
                onChange={(text) =>
                  change({
                    blocks: draft.blocks.map((b, i) =>
                      i === index ? { type: 'list', items: text.split('\n') } : b,
                    ),
                    reviewed: false,
                    origin: 'manual',
                  })
                }
              />
            ) : (
              <div className="table-editor">
                <TextareaField
                  label="Columnas separadas por |"
                  value={block.columns.join(' | ')}
                  onChange={(text) =>
                    change({
                      blocks: draft.blocks.map((b, i) =>
                        i === index
                          ? { ...block, columns: text.split('|').map((c) => c.trim()) }
                          : b,
                      ),
                      reviewed: false,
                    })
                  }
                />
                <TextareaField
                  label="Una fila por línea; celdas separadas por |"
                  rows={5}
                  value={block.rows.map((r) => r.join(' | ')).join('\n')}
                  onChange={(text) =>
                    change({
                      blocks: draft.blocks.map((b, i) =>
                        i === index
                          ? {
                              ...block,
                              rows: text.split('\n').map((r) => r.split('|').map((c) => c.trim())),
                            }
                          : b,
                      ),
                      reviewed: false,
                    })
                  }
                />
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="inline-actions">
        <Button
          variant="outline"
          size="sm"
          onPress={() =>
            change({ blocks: [...draft.blocks, { type: 'paragraph', text: '' }], reviewed: false })
          }
        >
          <Plus size={14} aria-hidden />
          Párrafo
        </Button>
        <Button
          variant="outline"
          size="sm"
          onPress={() =>
            change({ blocks: [...draft.blocks, { type: 'list', items: [''] }], reviewed: false })
          }
        >
          Lista
        </Button>
        <Button
          variant="outline"
          size="sm"
          onPress={() =>
            change({
              blocks: [
                ...draft.blocks,
                { type: 'table', columns: ['Concepto', 'Descripción'], rows: [['', '']] },
              ],
              reviewed: false,
            })
          }
        >
          Tabla
        </Button>
      </div>
      <footer>
        <Checkbox
          isSelected={draft.reviewed}
          isDisabled={draft.warnings.length > 0}
          onChange={review}
        >
          He revisado este apartado
        </Checkbox>
        <Button
          isPending={pending}
          isDisabled={!dirty && Boolean(section)}
          onPress={() => {
            void onSave(draft)
              .then(() => setDirty(false))
              .catch(() => undefined)
          }}
        >
          <Save size={15} aria-hidden />
          Guardar apartado
        </Button>
      </footer>
      {section?.reviewed && !dirty && (
        <p className="saved-message">
          <Check size={14} aria-hidden />
          Apartado revisado
        </p>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Generar «${definition.title}»?`}
        description="Se sustituirá el contenido de este apartado por un nuevo borrador de IA. Los demás apartados se conservarán. Guarda antes cualquier texto que quieras mantener."
        confirmLabel="Generar nuevo borrador"
        onConfirm={() => {
          setConfirm(false)
          onGenerate()
        }}
      />
    </section>
  )
}
