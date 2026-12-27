import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@doscientos/ui'
import { Copy, ExternalLink, Globe2, Link2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'

import { useSession } from '@/shared/lib/session'

import { publicationIssues, type Report } from '../domain/report'
import { Saved } from './common'
import { EmailComposer } from './email-composer'

export function PublicationPanel({
  report,
  open,
  onOpenChange,
  publish,
  revoke,
  pending,
  onEmailSent,
}: {
  report: Report
  open: boolean
  onOpenChange: (open: boolean) => void
  publish: () => void
  revoke: () => void
  pending: boolean
  onEmailSent: () => void
}) {
  const { config, role } = useSession()
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const issues = publicationIssues(report)
  const url = report.publication
    ? `${typeof window === 'undefined' ? '' : window.location.origin}/informe/${report.publication.token}`
    : ''
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="publication-dialog">
          <DialogHeader>
            <DialogTitle>Publicar y compartir</DialogTitle>
            <DialogDescription>
              Los cambios del borrador solo se comparten al publicar.
            </DialogDescription>
          </DialogHeader>
          {report.publication && (
            <div className="published-link">
              <span>
                <Globe2 size={17} aria-hidden />
                Versión publicada · Revisión {report.publication.version}
              </span>
              <p>{url}</p>
              <div className="inline-actions">
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() =>
                    void navigator.clipboard
                      .writeText(url)
                      .then(() => {
                        setCopied(true)
                        setCopyError(false)
                      })
                      .catch(() => setCopyError(true))
                  }
                >
                  <Copy size={14} aria-hidden />
                  Copiar enlace
                </Button>
                <a className="text-action" href={url} target="_blank" rel="noreferrer">
                  Abrir <ExternalLink size={14} aria-hidden />
                </a>
              </div>
              {copied && <Saved>Enlace copiado</Saved>}
              {copyError && (
                <p role="alert">
                  No se pudo copiar. Selecciona y copia el enlace que aparece arriba.
                </p>
              )}
              <small>Accesible para cualquier persona con el enlace.</small>
            </div>
          )}
          {report.publication && config?.email && ['owner', 'reviewer'].includes(role) && (
            <EmailComposer key={report.publication.token} report={report} onSent={onEmailSent} />
          )}
          {issues.length > 0 ? (
            <div className="publication-checklist">
              <strong>Antes de publicar</strong>
              <ul>
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="publication-ready">
              <ShieldCheck size={21} aria-hidden />
              <div>
                <strong>Listo para publicar</strong>
                <p>
                  Se incluirán {report.attachments.filter((a) => a.includeInPublication).length}{' '}
                  archivos.
                </p>
              </div>
            </div>
          )}
          <div className="publication-actions">
            {report.publication && (
              <Button variant="ghost" onPress={() => setConfirm(true)} isDisabled={pending}>
                Desactivar enlace
              </Button>
            )}
            <Button isDisabled={issues.length > 0} isPending={pending} onPress={publish}>
              <Link2 size={15} aria-hidden />
              {report.publication ? 'Actualizar versión publicada' : 'Publicar informe'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Desactivar el enlace del informe?"
        description="El enlace actual dejará de permitir la consulta. Podrás publicar de nuevo con otro enlace."
        confirmLabel="Desactivar enlace"
        destructive
        isPending={pending}
        onConfirm={() => {
          revoke()
          setConfirm(false)
        }}
      />
    </>
  )
}
