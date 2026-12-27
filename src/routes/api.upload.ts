import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { apiError, AppError, checkOrigin } from '../features/reports/infrastructure/server/config'
import { contextFor, requireEditor } from '../features/reports/infrastructure/server/context'
import { removeUploadedFile, uploadFile } from '../features/reports/infrastructure/server/files'
import { listJobs } from '../features/reports/infrastructure/server/jobs'
import { getReport, saveReport } from '../features/reports/infrastructure/server/report-store'

export const Route = createFileRoute('/api/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          checkOrigin(request)
          if (Number(request.headers.get('content-length') ?? 0) > 21 * 1024 * 1024)
            throw new AppError('El archivo supera el límite de 20 MB.', 413)
          const ctx = await contextFor(request)
          requireEditor(ctx)
          const form = await request.formData()
          const id = z.string().uuid().parse(form.get('reportId'))
          const version = z.coerce.number().int().positive().parse(form.get('version'))
          const file = form.get('file')
          if (!(file instanceof File)) throw new AppError('Selecciona un archivo.')
          const report = await getReport(ctx, id)
          if (report.version !== version)
            throw new AppError('El informe ha cambiado. Recarga antes de subir el archivo.', 409)
          if ((await listJobs(ctx, id)).some((j) => ['queued', 'running'].includes(j.status)))
            throw new AppError('Espera a que termine la generación.', 409)
          const attachment = await uploadFile(ctx, report, file)
          try {
            return Response.json(
              await saveReport(
                ctx,
                {
                  ...report,
                  attachments: [...report.attachments, attachment],
                  sections: report.sections.map((s) => ({ ...s, reviewed: false })),
                },
                version,
              ),
            )
          } catch (error) {
            await removeUploadedFile(ctx, attachment).catch(() => undefined)
            throw error
          }
        } catch (error) {
          return apiError(error)
        }
      },
    },
  },
})
