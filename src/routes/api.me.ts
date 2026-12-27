import { createFileRoute } from '@tanstack/react-router'

import { apiError } from '../features/reports/infrastructure/server/config'
import { contextFor } from '../features/reports/infrastructure/server/context'
export const Route = createFileRoute('/api/me')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const context = await contextFor(request)
          return Response.json(
            { role: context.role, organizationId: context.organizationId },
            { headers: { 'Cache-Control': 'private, no-store' } },
          )
        } catch (error) {
          return apiError(error)
        }
      },
    },
  },
})
