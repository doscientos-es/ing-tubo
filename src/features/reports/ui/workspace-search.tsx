import { ResponsiveDialog, GlobalSearch } from '@doscientos/ui'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { useSession } from '@/shared/lib/session'

import { workspaceQuery } from '../application/queries'

export function WorkspaceSearch({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [query, setQuery] = useState('')
  const { email } = useSession()
  const navigate = useNavigate()
  const workspace = useQuery({
    ...workspaceQuery(email ?? 'anonymous'),
    enabled: open && Boolean(email),
  })
  const destinations = [
    { id: 'new', title: 'Crear un nuevo informe', to: '/informes/nuevo' },
    { id: 'reports', title: 'Todos los informes', to: '/' },
    { id: 'files', title: 'Archivos de las obras', to: '/archivos' },
    { id: 'template', title: 'Estructura y plantilla', to: '/plantilla' },
    { id: 'settings', title: 'Ajustes del espacio', to: '/ajustes' },
  ]
  const reports =
    workspace.data?.reports.map((report) => ({
      id: report.id,
      title: `${report.details.reference} · ${report.details.title}`,
      to: `/informes/${report.id}`,
    })) ?? []
  const items = [...destinations, ...reports]
    .filter((item) => item.title.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')))
    .slice(0, 12)
  return (
    <ResponsiveDialog title="Buscar en tu espacio" open={open} onOpenChange={onOpenChange}>
      <GlobalSearch
        label="Buscar informes y secciones"
        placeholder="Busca una obra, referencia o sección…"
        query={query}
        onQueryChange={setQuery}
        items={items}
        loading={workspace.isFetching}
        emptyMessage="No encontramos resultados. Prueba con otro nombre o referencia."
        focusOnMount
        onAction={(item) => {
          onOpenChange(false)
          setQuery('')
          void navigate({ href: item.to })
        }}
      />
    </ResponsiveDialog>
  )
}
