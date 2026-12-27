import { createFileRoute } from '@tanstack/react-router'

import { LibraryPage } from '@/features/reports'
export const Route = createFileRoute('/_workspace/')({
  validateSearch: (input: Record<string, unknown>) => ({
    q: typeof input.q === 'string' ? input.q.slice(0, 200) : '',
    status: ['todos', 'borradores', 'publicados'].includes(String(input.status))
      ? String(input.status)
      : 'todos',
  }),
  component: LibraryRoute,
})

function LibraryRoute() {
  return <LibraryPage search={Route.useSearch()} />
}
