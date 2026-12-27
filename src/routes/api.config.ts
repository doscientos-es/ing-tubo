import { createFileRoute } from '@tanstack/react-router'

import { config } from '../features/reports/infrastructure/server/config'

export const Route = createFileRoute('/api/config')({
  server: {
    handlers: {
      GET: () => {
        const env = config()
        return Response.json(
          {
            test: env.test,
            ai: env.ai,
            imageAi: env.imageAi || env.test,
            email: env.email || env.test,
            supabaseUrl: env.url,
            supabaseKey: env.key,
          },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      },
    },
  },
})
