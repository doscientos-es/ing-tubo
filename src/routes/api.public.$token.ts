import { createFileRoute } from '@tanstack/react-router'

import { publicationSnapshot } from '../features/reports/domain/report'
import { apiError } from '../features/reports/infrastructure/server/config'
import { assetUrls } from '../features/reports/infrastructure/server/files'
import { exportPdf } from '../features/reports/infrastructure/server/pdf'
import { readPublication } from '../features/reports/infrastructure/server/publication'

export const Route = createFileRoute('/api/public/$token')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { report, ctx } = await readPublication(params.token)
          if (new URL(request.url).searchParams.get('pdf') === '1')
            return exportPdf(ctx, report, true)
          return Response.json(
            {
              report: publicationSnapshot(report),
              assetUrls: await assetUrls(ctx, report, params.token),
            },
            { headers: { 'Cache-Control': 'private, no-store' } },
          )
        } catch (error) {
          return apiError(error)
        }
      },
    },
  },
})
