import {
  Button,
  SearchField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@doscientos/ui'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, FileText, Plus, Search } from 'lucide-react'

import { useSession } from '@/shared/lib/session'

import { workspaceQuery } from '../application/queries'
import { Empty, ErrorNotice, LoadingPage, StatusBadge } from './common'

export type LibrarySearch = { q: string; status: string }
export function LibraryPage({ search }: { search: LibrarySearch }) {
  const { email } = useSession()
  const query = useQuery(workspaceQuery(email ?? 'anonymous'))
  const navigate = useNavigate()
  if (query.isPending) return <LoadingPage />
  if (query.error)
    return (
      <div className="page-stack">
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      </div>
    )
  const reports = query.data.reports
  const filtered = reports.filter((report) => {
    const text =
      `${report.details.title} ${report.details.reference} ${report.details.client} ${report.details.location}`.toLocaleLowerCase(
        'es',
      )
    return (
      text.includes(search.q.toLocaleLowerCase('es')) &&
      (search.status === 'todos' ||
        (search.status === 'publicados' ? Boolean(report.publication) : !report.publication))
    )
  })
  const change = (patch: Partial<LibrarySearch>) =>
    void navigate({ to: '/', search: { ...search, ...patch }, replace: true })
  return (
    <main className="page-stack library-page">
      <header className="page-heading">
        <div>
          <h1>Informes</h1>
        </div>
        <Link className="primary-link" to="/informes/nuevo">
          <Plus size={17} aria-hidden />
          Nuevo informe
        </Link>
      </header>
      {reports.length > 0 && (
        <dl className="library-status-summary" aria-label="Resumen de informes">
          <div>
            <dt>Informes</dt>
            <dd>{reports.length}</dd>
          </div>
          <div>
            <dt>Publicados</dt>
            <dd>{reports.filter((r) => r.publication).length}</dd>
          </div>
          <div>
            <dt>Por revisar</dt>
            <dd>
              {
                reports.filter(
                  (r) => r.sections.length === 0 || r.sections.some((s) => !s.reviewed),
                ).length
              }
            </dd>
          </div>
        </dl>
      )}
      <section className="list-surface">
        <div className="list-toolbar">
          <div className="filter-tabs" aria-label="Filtrar informes">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'borradores', label: 'Borradores' },
              { id: 'publicados', label: 'Publicados' },
            ].map((tab) => (
              <Button
                key={tab.id}
                variant="ghost"
                size="sm"
                className={search.status === tab.id ? 'filter-active' : ''}
                aria-pressed={search.status === tab.id}
                onPress={() => change({ status: tab.id })}
              >
                {tab.label}
              </Button>
            ))}
          </div>
          <SearchField
            aria-label="Buscar informes"
            placeholder="Buscar por obra, cliente o referencia…"
            value={search.q}
            onChange={(q) => change({ q })}
            className="library-search"
          />
        </div>
        {!reports.length ? (
          <Empty title="Aún no hay informes">Aquí encontrarás los expedientes de tus obras.</Empty>
        ) : !filtered.length ? (
          <Empty
            title="No encontramos ese informe"
            action={
              <Button variant="outline" onPress={() => change({ q: '', status: 'todos' })}>
                Limpiar filtros
              </Button>
            }
          >
            <Search size={16} aria-hidden /> Prueba con otra referencia, nombre de obra o cliente.
          </Empty>
        ) : (
          <div className="table-scroll">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Informe / obra</TableHead>
                  <TableHead className="table-secondary">Cliente</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="table-secondary">Actualizado</TableHead>
                  <TableHead className="table-secondary">
                    <span className="sr-only">Abrir</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell>
                      <Link
                        className="report-row-link"
                        to="/informes/$reportId"
                        params={{ reportId: report.id }}
                        search={{ view: 'documento' }}
                      >
                        <span className="row-document-icon">
                          <FileText size={19} aria-hidden />
                        </span>
                        <span>
                          <strong>{report.details.title}</strong>
                          <small>
                            {report.details.reference} · {report.details.location}
                          </small>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="table-secondary">
                      <span className="cell-client">{report.details.client}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge report={report} />
                    </TableCell>
                    <TableCell className="muted-text table-secondary">
                      {new Date(report.updatedAt).toLocaleDateString('es-ES', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </TableCell>
                    <TableCell className="table-secondary">
                      <Link
                        className="row-open"
                        aria-label={`Abrir ${report.details.title}`}
                        to="/informes/$reportId"
                        params={{ reportId: report.id }}
                        search={{ view: 'documento' }}
                      >
                        <ArrowUpRight size={17} aria-hidden />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </main>
  )
}
