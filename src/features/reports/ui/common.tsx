import { Button, Skeleton } from '@doscientos/ui'
import { AlertCircle, ArrowRight, Check, FileText } from 'lucide-react'
import type { ReactNode } from 'react'

import type { Report } from '../domain/report'

export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="notice error-notice" role="alert">
      <AlertCircle size={18} aria-hidden />
      <div>
        <p>{error instanceof Error ? error.message : String(error)}</p>
        {retry && (
          <Button variant="outline" size="sm" onPress={retry}>
            Reintentar
          </Button>
        )}
      </div>
    </div>
  )
}
export function LoadingPage() {
  return (
    <div className="page-stack" aria-label="Cargando">
      <Skeleton className="h-9 w-60" />
      <Skeleton className="h-5 w-96 max-w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  )
}
export function StatusBadge({ report }: { report: Report }) {
  const reviewed = report.sections.length > 0 && report.sections.every((s) => s.reviewed)
  const current = report.publication?.version === report.version
  return (
    <span className={`status-badge ${current ? 'published' : reviewed ? 'reviewed' : 'draft'}`}>
      <span />
      {current ? 'Publicado' : reviewed ? 'Revisado' : 'Borrador'}
    </span>
  )
}
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span>ING-TUBO</span>
    </div>
  )
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <FileText size={24} aria-hidden />
      </span>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  )
}
export function Saved({ children }: { children: ReactNode }) {
  return (
    <output className="saved-message">
      <Check size={15} aria-hidden />
      {children}
    </output>
  )
}
export function ActionArrow() {
  return <ArrowRight size={16} aria-hidden />
}
