import { Button } from '@doscientos/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCheck,
  Clock3,
  Globe2,
  Link2,
  Mail,
  FileText,
  Paperclip,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'

import { apiRequest, downloadPdf } from '@/shared/lib/client'
import { useSession } from '@/shared/lib/session'

import type { Action } from '../application/contracts'
import { reportQuery } from '../application/queries'
import type { Attachment, ReportSection } from '../domain/report'
import { Empty, ErrorNotice, LoadingPage, StatusBadge } from './common'
import { DetailsForm } from './details-form'
import { PublicationPanel } from './publication-panel'
import { ReportDocument } from './report-document'
import { ReportFiles } from './report-files'
import { ReportSidebar } from './report-sidebar'
import { SectionEditor } from './section-editor'

export type ReportView = 'documento' | 'contenido' | 'archivos' | 'datos' | 'actividad'
export function ReportPage({ id, view }: { id: string; view: ReportView }) {
  const { email, config } = useSession()
  const cache = useQueryClient()
  const navigate = useNavigate()
  const query = useQuery(reportQuery(id, email ?? 'anonymous'))
  const [selected, setSelected] = useState('')
  const [sharing, setSharing] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState<unknown>(null)
  const refresh = async () => {
    await cache.invalidateQueries({ queryKey: ['report', email, id] })
    await cache.invalidateQueries({ queryKey: ['workspace'] })
  }
  const mutation = useMutation({
    mutationFn: (action: Action) => apiRequest<unknown>(action),
    onSuccess: refresh,
  })
  if (query.isPending) return <LoadingPage />
  if (query.error)
    return (
      <div className="page-stack">
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      </div>
    )
  const { report, assetUrls, jobs } = query.data
  const running = jobs.find((j) => ['queued', 'running'].includes(j.status))
  const busy = mutation.isPending || Boolean(running)
  const definition =
    report.template.sections.find((s) => s.id === selected) ?? report.template.sections[0]
  if (!definition)
    return <ErrorNotice error={new Error('La plantilla necesita al menos un apartado.')} />
  const section = report.sections.find((s) => s.id === definition.id)
  const changeView = (next: ReportView) =>
    void navigate({
      to: '/informes/$reportId',
      params: { reportId: id },
      search: { view: next },
      replace: true,
    })
  const generate = (sectionIds: string[]) =>
    mutation.mutate({ action: 'generate', id, version: report.version, sectionIds })
  const saveSection = (next: ReportSection) =>
    mutation.mutateAsync({ action: 'section', id, version: report.version, section: next })
  const saveFile = async (attachment: Attachment) => {
    await mutation.mutateAsync({ action: 'attachment', id, version: report.version, attachment })
  }
  return (
    <main className="report-workspace">
      <div className="report-workspace-header">
        <Link className="back-link" to="/" search={{ q: '', status: 'todos' }}>
          <ArrowLeft size={14} aria-hidden />
          Informes
        </Link>
        <div className="report-title-row">
          <div>
            <div className="report-title-meta">
              <span>{report.details.reference}</span>
              <StatusBadge report={report} />
            </div>
            <h1>{report.details.title}</h1>
            <p>
              {report.details.client} <span>·</span> {report.details.location}
            </p>
          </div>
          <div className="inline-actions">
            <Button
              variant="outline"
              isPending={pdfBusy}
              pendingLabel="Preparando PDF…"
              onPress={() =>
                void (async () => {
                  setPdfBusy(true)
                  setPdfError(null)
                  try {
                    await downloadPdf(id)
                  } catch (error) {
                    setPdfError(error)
                  } finally {
                    setPdfBusy(false)
                  }
                })()
              }
            >
              <ArrowDownToLine size={15} aria-hidden />
              Descargar PDF
            </Button>
            <Button onPress={() => setSharing(true)}>
              <Link2 size={15} aria-hidden />
              Compartir
            </Button>
          </div>
        </div>
        {report.sections.length === 0 && !report.publication ? (
          <nav
            className="creation-stages report-creation-stages"
            aria-label="Preparación del informe"
          >
            {[
              { view: 'datos', label: 'Datos', icon: <FileText size={14} aria-hidden /> },
              {
                view: 'archivos',
                label: 'Archivos',
                icon: <Paperclip size={14} aria-hidden />,
              },
              { view: 'contenido', label: 'Revisión', icon: <CheckCheck size={14} aria-hidden /> },
            ].map((step) => (
              <Button
                key={step.view}
                variant="ghost"
                size="sm"
                onPress={() => changeView(step.view as ReportView)}
                aria-current={view === step.view ? 'step' : false}
              >
                {step.icon}
                {step.label}
              </Button>
            ))}
          </nav>
        ) : (
          <nav className="report-tabs" aria-label="Vistas del informe">
            {[
              { id: 'documento', label: 'Documento' },
              { id: 'contenido', label: 'Contenido y revisión' },
              { id: 'archivos', label: `Archivos (${report.attachments.length})` },
              { id: 'datos', label: 'Datos de la obra' },
              { id: 'actividad', label: 'Actividad' },
            ].map((tab) => (
              <Button
                variant="ghost"
                key={tab.id}
                className={view === tab.id ? 'tab-active' : ''}
                onPress={() => changeView(tab.id as ReportView)}
                aria-current={view === tab.id ? 'page' : false}
              >
                {tab.label}
              </Button>
            ))}
          </nav>
        )}
      </div>
      {mutation.error || pdfError ? (
        <div className="report-notice">
          <ErrorNotice error={mutation.error || pdfError} />
        </div>
      ) : null}
      {jobs[0]?.status === 'failed' && jobs[0].error && (
        <div className="report-notice">
          <ErrorNotice error={new Error(jobs[0].error)} />
        </div>
      )}
      {running && (
        <output className="generation-status">
          <Sparkles size={17} aria-hidden />
          <span>
            <strong>
              {running.status === 'queued'
                ? 'En cola'
                : running.kind === 'image'
                  ? 'Generando imagen'
                  : 'Generando contenido'}
            </strong>
            <span className="generation-count">
              {running.status === 'queued'
                ? ''
                : running.kind === 'image'
                  ? 'Puedes continuar cuando esté lista'
                  : `${running.completed}/${running.total} apartados`}
            </span>
          </span>
          <progress value={running.completed} max={running.total} />
        </output>
      )}
      {report.publication && report.publication.version !== report.version && (
        <div className="draft-change-notice">
          <Globe2 size={14} aria-hidden />
          Borrador modificado · Publicada r{report.publication.version}
          <Button size="sm" variant="ghost" onPress={() => setSharing(true)}>
            Ver publicación <ArrowUpRight size={13} aria-hidden />
          </Button>
        </div>
      )}
      {view === 'documento' || view === 'contenido' ? (
        <div className="report-layout">
          <ReportSidebar
            report={report}
            selected={definition.id}
            editing={view === 'contenido'}
            onSelect={setSelected}
            ai={Boolean(config?.ai)}
            busy={busy}
            onGenerate={() =>
              generate(
                report.template.sections
                  .filter((s) => !report.sections.some((r) => r.id === s.id))
                  .map((s) => s.id),
              )
            }
          />
          <div className="report-main-content">
            {view === 'documento' ? (
              <>
                <div className="document-toolbar">
                  <span>Vista online · Revisión {report.version}</span>
                  <Button variant="ghost" size="sm" onPress={() => changeView('contenido')}>
                    Editar contenido <ArrowUpRight size={13} aria-hidden />
                  </Button>
                </div>
                <ReportDocument report={report} assetUrls={assetUrls} />
              </>
            ) : (
              <>
                <SectionEditor
                  key={`${id}-${definition.id}-${report.version}`}
                  definition={definition}
                  section={section}
                  onSave={saveSection}
                  onGenerate={() => generate([definition.id])}
                  pending={busy}
                  ai={Boolean(config?.ai)}
                />
                {!config?.ai && (
                  <p className="help-text">
                    Puedes preparar y revisar el contenido manualmente. La generación con IA estará
                    disponible cuando se configure OpenAI.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      ) : view === 'archivos' ? (
        <div className="detail-panel">
          <ReportFiles
            report={report}
            assetUrls={assetUrls}
            onSaved={refresh}
            onUpdate={saveFile}
            disabled={busy}
          />
          <div className="files-next-action">
            <Button variant="outline" onPress={() => changeView('contenido')}>
              Continuar a revisión <ArrowUpRight size={14} aria-hidden />
            </Button>
          </div>
        </div>
      ) : view === 'datos' ? (
        <div className="detail-panel">
          <DetailsForm
            key={report.version}
            initial={report.details}
            pending={busy}
            onSave={(details) =>
              mutation.mutate({ action: 'details', id, version: report.version, details })
            }
            error={mutation.error}
          />
          <p className="help-text">
            Modificar los datos de obra vuelve a dejar los apartados pendientes de revisión.
          </p>
        </div>
      ) : (
        <div className="detail-panel activity-panel">
          <header className="panel-heading">
            <h2>Actividad del expediente</h2>
            <p>Generaciones y publicación del informe.</p>
          </header>
          <div className="activity-row">
            <span className="activity-icon">
              <Clock3 size={17} aria-hidden />
            </span>
            <div>
              <strong>Expediente creado</strong>
              <p>{new Date(report.createdAt).toLocaleString('es-ES')}</p>
            </div>
          </div>
          {report.publication && (
            <div className="activity-row">
              <span className="activity-icon">
                <Globe2 size={17} aria-hidden />
              </span>
              <div>
                <strong>Publicada la revisión {report.publication.version}</strong>
                <p>{new Date(report.publication.publishedAt).toLocaleString('es-ES')}</p>
              </div>
            </div>
          )}
          {jobs.map((job) => (
            <div className="activity-row" key={job.id}>
              <span className="activity-icon">
                {job.status === 'completed' ? (
                  <Check size={17} aria-hidden />
                ) : (
                  <Sparkles size={17} aria-hidden />
                )}
              </span>
              <div>
                <strong>
                  {
                    {
                      queued: 'Generación en cola',
                      running: 'Generación en curso',
                      completed: job.kind === 'image' ? 'Imagen generada' : 'Contenido generado',
                      failed: 'Generación interrumpida',
                    }[job.status]
                  }
                </strong>
                <p>
                  {job.kind === 'image' ? 'Imagen' : `${job.completed}/${job.total} apartados`} ·{' '}
                  {new Date(job.createdAt).toLocaleString('es-ES')}
                </p>
                {job.error && <p role="alert">{job.error}</p>}
              </div>
            </div>
          ))}
          {query.data.deliveries?.map((delivery) => (
            <div className="activity-row" key={delivery.id}>
              <span className="activity-icon">
                <Mail size={17} aria-hidden />
              </span>
              <div>
                <strong>
                  {
                    {
                      queued: 'Correo en curso',
                      sent: 'Correo enviado',
                      failed: 'Envío rechazado',
                      unknown: 'Envío sin confirmar',
                    }[delivery.status]
                  }
                </strong>
                <p>
                  {delivery.to.join(', ')} · {new Date(delivery.createdAt).toLocaleString('es-ES')}
                </p>
              </div>
            </div>
          ))}
          {jobs.length === 0 && !query.data.deliveries?.length && (
            <Empty title="Sin actividad">Aquí aparecerán las generaciones y los envíos.</Empty>
          )}
        </div>
      )}
      <PublicationPanel
        report={report}
        open={sharing}
        onOpenChange={setSharing}
        pending={mutation.isPending}
        publish={() => mutation.mutate({ action: 'publish', id, version: report.version })}
        revoke={() => mutation.mutate({ action: 'revoke', id, version: report.version })}
        onEmailSent={() => void refresh()}
      />
    </main>
  )
}
