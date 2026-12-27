import { createFileRoute } from '@tanstack/react-router'

import { workspaceRequest } from '../features/reports/infrastructure/server/workspace'
export const Route = createFileRoute('/api/workspace')({
  server: { handlers: { POST: ({ request }) => workspaceRequest(request) } },
})
