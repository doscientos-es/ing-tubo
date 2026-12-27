import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, CheckCheck, FileText, Paperclip } from 'lucide-react'

import { access, accessContext } from '@/shared/lib/access'
import { apiRequest } from '@/shared/lib/client'
import { useSession } from '@/shared/lib/session'

import type { Report, ReportDetails } from '../domain/report'
import { blankDetails, DetailsForm } from './details-form'

export function NewReportPage() {
  const { role } = useSession()
  const navigate = useNavigate()
  const create = useMutation({
    mutationFn: (details: ReportDetails) => apiRequest<Report>({ action: 'create', details }),
    onSuccess: (report) =>
      navigate({
        to: '/informes/$reportId',
        params: { reportId: report.id },
        search: { view: 'archivos' },
      }),
  })
  if (!access.can(accessContext(role), 'reports.edit'))
    return (
      <main className="page-stack">
        <h1>Acceso de consulta</h1>
        <p>Tu cuenta puede consultar los informes del espacio.</p>
      </main>
    )
  return (
    <main className="page-stack new-report-page">
      <header className="new-report-heading">
        <Link className="back-link" to="/" search={{ q: '', status: 'todos' }}>
          <ArrowLeft size={14} aria-hidden />
          Informes
        </Link>
        <h1>Nuevo informe</h1>
        <ol className="creation-stages" aria-label="Preparación del informe">
          <li aria-current="step">
            <FileText size={14} aria-hidden />
            <span>Datos de obra</span>
          </li>
          <li>
            <Paperclip size={14} aria-hidden />
            <span>Archivos</span>
          </li>
          <li>
            <CheckCheck size={14} aria-hidden />
            <span>Revisión</span>
          </li>
        </ol>
      </header>
      <DetailsForm
        initial={blankDetails}
        onSave={(details) => create.mutate(details)}
        pending={create.isPending}
        label="Crear informe"
        error={create.error}
        creating
      />
    </main>
  )
}
