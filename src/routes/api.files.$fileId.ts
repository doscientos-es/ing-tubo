import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { apiError, AppError } from '../features/reports/infrastructure/server/config'
import { contextFor } from '../features/reports/infrastructure/server/context'
import { readAttachment } from '../features/reports/infrastructure/server/files'
import { readPublication } from '../features/reports/infrastructure/server/publication'
import { getReport } from '../features/reports/infrastructure/server/report-store'

export const Route = createFileRoute('/api/files/$fileId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const url = new URL(request.url)
          const reportId = z.string().uuid().parse(url.searchParams.get('report'))
          const token = url.searchParams.get('share')
          const publication = token ? await readPublication(token) : null
          const ctx = publication?.ctx ?? (await contextFor(request))
          const report = publication?.report ?? (await getReport(ctx, reportId))
          if (report.id !== reportId) throw new AppError('Archivo no encontrado.', 404)
          const file = report.attachments.find((a) => a.id === params.fileId)
          if (!file) throw new AppError('Archivo no encontrado.', 404)
          const bytes = await readAttachment(ctx, file)
          return new Response(new Uint8Array(bytes), {
            headers: {
              'Content-Type': file.mime,
              'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
              'Cache-Control': 'private, no-store',
              'X-Content-Type-Options': 'nosniff',
              'Content-Security-Policy': "default-src 'none'; sandbox",
            },
          })
        } catch (error) {
          return apiError(error)
        }
      },
    },
  },
})
