import { createFileRoute } from '@tanstack/react-router'

import { ReportPage, type ReportView } from '@/features/reports'
export const Route = createFileRoute('/_workspace/informes/$reportId')({
  validateSearch: (input: Record<string, unknown>): { view: ReportView } => ({
    view: ['documento', 'contenido', 'archivos', 'datos', 'actividad'].includes(String(input.view))
      ? (String(input.view) as ReportView)
      : 'documento',
  }),
  component: ReportRoute,
})

function ReportRoute() {
  return <ReportPage id={Route.useParams().reportId} view={Route.useSearch().view} />
}
