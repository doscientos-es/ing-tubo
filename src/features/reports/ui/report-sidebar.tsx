import { Button, SelectField } from '@doscientos/ui'
import { Check, Circle, FileText, Sparkles } from 'lucide-react'

import type { Report } from '../domain/report'

export function ReportSidebar({
  report,
  selected,
  editing,
  onSelect,
  ai,
  busy,
  onGenerate,
}: {
  report: Report
  selected: string
  editing: boolean
  onSelect: (id: string) => void
  ai: boolean
  busy: boolean
  onGenerate: () => void
}) {
  const done = report.sections.filter((s) => s.reviewed).length
  return (
    <aside className="report-sidebar">
      <div className="outline-heading">
        <FileText size={16} aria-hidden />
        <strong>Contenido</strong>
      </div>
      {editing && (
        <div className="mobile-section-picker">
          <SelectField
            label="Apartado"
            items={report.template.sections}
            getItemKey={(s) => s.id}
            getItemLabel={(s) =>
              `${String(report.template.sections.indexOf(s) + 1).padStart(2, '0')} · ${s.title}`
            }
            value={selected}
            onChange={(value) => {
              if (value) onSelect(String(value))
            }}
          />
          <span>
            {done}/{report.template.sections.length} revisados
          </span>
        </div>
      )}
      <nav className={editing ? 'editing-outline' : ''} aria-label="Apartados del informe">
        {report.template.sections.map((definition, index) => {
          const section = report.sections.find((s) => s.id === definition.id)
          return editing ? (
            <Button
              variant="ghost"
              key={definition.id}
              className={`outline-item ${selected === definition.id ? 'outline-active' : ''}`}
              onPress={() => onSelect(definition.id)}
            >
              <span className="outline-number">{String(index + 1).padStart(2, '0')}</span>
              <span>{definition.title}</span>
              {section?.reviewed ? (
                <Check size={14} aria-label="Revisado" />
              ) : (
                <Circle size={11} aria-label="Pendiente" />
              )}
            </Button>
          ) : (
            <a className="outline-item" key={definition.id} href={`#section-${definition.id}`}>
              <span className="outline-number">{String(index + 1).padStart(2, '0')}</span>
              <span>{definition.title}</span>
              {section?.reviewed && <Check size={14} aria-label="Revisado" />}
            </a>
          )
        })}
      </nav>
      <div className="outline-progress">
        <span>
          Revisados{' '}
          <strong>
            {done}/{report.template.sections.length}
          </strong>
        </span>
        <progress max={report.template.sections.length} value={done} />
      </div>
      {!report.sections.length && (
        <Button isDisabled={!ai || busy} onPress={onGenerate}>
          <Sparkles size={15} aria-hidden />
          Generar borrador
        </Button>
      )}
    </aside>
  )
}
