import { createFileRoute } from '@tanstack/react-router'

import { apiError } from '../features/reports/infrastructure/server/config'
import { publicationOgImage } from '../features/reports/infrastructure/server/og'

export const Route = createFileRoute('/api/og/$token')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          return await publicationOgImage(params.token)
        } catch (error) {
          return apiError(error)
        }
      },
    },
  },
})
