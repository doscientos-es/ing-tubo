import { Button } from '@doscientos/ui'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownToLine, ShieldCheck } from 'lucide-react'
import { useState } from 'react'

import { checkedResponse } from '@/shared/lib/client'

import type { ReportEnvelope } from '../application/contracts'
import { Brand, ErrorNotice, LoadingPage } from './common'
import { ReportDocument } from './report-document'

export function PublicReportPage({ token }: { token: string }) {
  const query = useQuery({
    queryKey: ['public-report', token],
    queryFn: async ({ signal }) =>
      (
        await checkedResponse(
          await fetch(`/api/public/${encodeURIComponent(token)}`, { signal, cache: 'no-store' }),
        )
      ).json() as Promise<ReportEnvelope>,
    retry: false,
    refetchInterval: 300000,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  if (query.isPending) return <LoadingPage />
  if (query.error)
    return (
      <main className="public-error">
        <Brand />
        <h1>Este informe no está disponible</h1>
        <p>
          El enlace puede haberse desactivado. Solicita un enlace actualizado a la persona que te lo
          envió.
        </p>
        <ErrorNotice error={query.error} />
      </main>
    )
  const { report, assetUrls } = query.data
  async function download() {
    setBusy(true)
    setError(null)
    try {
      const response = await checkedResponse(
        await fetch(`/api/public/${encodeURIComponent(token)}?pdf=1`),
      )
      const url = URL.createObjectURL(await response.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = `informe-${report.details.reference.replace(/[^\w-]/g, '-')}.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="public-report">
      <header className="public-toolbar">
        <Brand compact />
        <span>
          <ShieldCheck size={15} aria-hidden />
          Revisión {report.version} · {report.details.reference}
        </span>
        <Button
          variant="outline"
          isPending={busy}
          pendingLabel="Preparando PDF…"
          onPress={() => void download()}
        >
          <ArrowDownToLine size={15} aria-hidden />
          Descargar PDF
        </Button>
      </header>
      {error ? <ErrorNotice error={error} /> : null}
      <div className="public-document">
        <ReportDocument report={report} assetUrls={assetUrls} published />
      </div>
      <footer className="public-page-footer">
        Documento compartido por Ing-Tubo ·{' '}
        {new Date(report.publication?.publishedAt ?? report.updatedAt).toLocaleDateString('es-ES')}
      </footer>
    </main>
  )
}
