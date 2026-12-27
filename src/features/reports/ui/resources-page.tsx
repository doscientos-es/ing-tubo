import {
  SearchField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@doscientos/ui'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { FileText, Image } from 'lucide-react'
import { useState } from 'react'

import { useSession } from '@/shared/lib/session'

import { workspaceQuery } from '../application/queries'
import { Empty, ErrorNotice, LoadingPage } from './common'

export function ResourcesPage() {
  const { email } = useSession()
  const query = useQuery(workspaceQuery(email ?? 'anonymous'))
  const [search, setSearch] = useState('')
  if (query.isPending) return <LoadingPage />
  if (query.error)
    return (
      <div className="page-stack">
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      </div>
    )
  const files = query.data.reports
    .flatMap((report) => report.attachments.map((file) => ({ file, report })))
    .filter(({ file, report }) =>
      `${file.name} ${report.details.title}`
        .toLocaleLowerCase('es')
        .includes(search.toLocaleLowerCase('es')),
    )
  return (
    <main className="page-stack">
      <header className="page-heading">
        <div>
          <h1>Archivos</h1>
        </div>
      </header>
      <section className="list-surface">
        <div className="list-toolbar">
          <strong>{files.length} archivos</strong>
          <SearchField
            aria-label="Buscar archivos"
            placeholder="Buscar por archivo u obra…"
            value={search}
            onChange={setSearch}
          />
        </div>
        {files.length === 0 ? (
          <Empty title={search ? 'Sin resultados' : 'Sin archivos'}>
            {search ? 'Prueba con otro nombre u obra.' : 'Añade archivos desde cada informe.'}
          </Empty>
        ) : (
          <div className="table-scroll">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Archivo</TableHead>
                  <TableHead>Informe</TableHead>
                  <TableHead>Visibilidad</TableHead>
                  <TableHead>Tamaño</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {files.map(({ file, report }) => (
                  <TableRow key={file.id}>
                    <TableCell>
                      <span className="resource-name">
                        {file.mime.startsWith('image/') ? (
                          <Image size={17} aria-hidden />
                        ) : (
                          <FileText size={17} aria-hidden />
                        )}
                        {file.name}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/informes/$reportId"
                        params={{ reportId: report.id }}
                        search={{ view: 'archivos' }}
                      >
                        {report.details.reference}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="status-badge draft">
                        <span />
                        {file.includeInPublication ? 'Para compartir' : 'Solo interno'}
                      </span>
                    </TableCell>
                    <TableCell>{(file.size / 1024 / 1024).toFixed(2)} MB</TableCell>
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
