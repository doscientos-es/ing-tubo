import { createFileRoute } from '@tanstack/react-router'

import { PublicReportPage } from '@/features/reports'
export const Route = createFileRoute('/informe/$token')({
  ssr: false,
  component: PublicRoute,
})

function PublicRoute() {
  return <PublicReportPage token={Route.useParams().token} />
}
