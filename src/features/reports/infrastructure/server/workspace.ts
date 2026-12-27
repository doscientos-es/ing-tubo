import { randomUUID } from 'node:crypto'

import { actionSchema } from '../../application/contracts'
import { createReport } from '../../domain/report'
import { config, AppError, checkOrigin, apiError } from './config'
import { contextFor, requireEditor, requirePublisher, type Context } from './context'
import { listDeliveries, sendReportEmail } from './deliveries'
import { exampleReport } from './example'
import { assetUrls } from './files'
import { enqueueJob, listJobs } from './jobs'
import { exportPdf } from './pdf'
import { publishReport, revokePublication } from './publication'
import {
  getReport,
  getTemplate,
  insertReport,
  listReports,
  saveReport,
  saveTemplate,
} from './report-store'

async function dispatch(request: Request) {
  checkOrigin(request)
  if (Number(request.headers.get('content-length') ?? 0) > 2_000_000)
    throw new AppError('La petición es demasiado grande.', 413)
  const parsed = actionSchema.safeParse(await request.json())
  if (!parsed.success)
    throw new AppError(parsed.error.issues[0]?.message ?? 'Revisa los datos de la petición.')
  const input = parsed.data
  const ctx = await contextFor(request)
  if (input.action === 'list')
    return { reports: await listReports(ctx), template: await getTemplate(ctx) }
  if (input.action === 'template') return getTemplate(ctx)
  if (input.action === 'save-template') {
    requirePublisher(ctx)
    return saveTemplate(ctx, input.template)
  }
  if (input.action === 'get') return envelope(ctx, input.id)
  if (input.action === 'pdf') return exportPdf(ctx, await getReport(ctx, input.id))
  requireEditor(ctx)
  if (input.action === 'example') {
    if (!config().test)
      throw new AppError('Los ejemplos solo están disponibles en modo local.', 403)
    return insertReport(ctx, exampleReport())
  }
  if (input.action === 'create')
    return insertReport(
      ctx,
      createReport(input.details, await getTemplate(ctx), randomUUID(), new Date().toISOString()),
    )
  const report = await getReport(ctx, input.id)
  if (report.version !== input.version)
    throw new AppError('Hay una versión más reciente. Recarga para conservar los cambios.', 409)
  if (input.action === 'publish') return publishReport(ctx, report)
  if (input.action === 'revoke') return revokePublication(ctx, report)
  if (input.action === 'send-email') return sendReportEmail(ctx, report, input.delivery)
  if (input.action === 'generate') {
    if (
      new Set(input.sectionIds).size !== input.sectionIds.length ||
      input.sectionIds.some((s) => !report.template.sections.some((t) => t.id === s))
    )
      throw new AppError('Selecciona apartados válidos.')
    return enqueueJob(ctx, report, input.sectionIds)
  }
  if (input.action === 'generate-image') {
    const ids = [...new Set([input.image.baseImageId, ...input.image.sourceIds].filter(Boolean))]
    const sources = ids.map((id) => report.attachments.find((a) => a.id === id))
    if (sources.some((a) => !a)) throw new AppError('Selecciona archivos de este informe.')
    if (
      input.image.baseImageId &&
      !report.attachments.some(
        (a) => a.id === input.image.baseImageId && a.mime.startsWith('image/'),
      )
    )
      throw new AppError('La foto base debe ser una imagen del informe.')
    if (sources.reduce((sum, a) => sum + (a?.size ?? 0), 0) > 20 * 1024 * 1024)
      throw new AppError('Las referencias seleccionadas pueden ocupar hasta 20 MB en total.')
    if (
      input.image.sectionId &&
      !report.template.sections.some((s) => s.id === input.image.sectionId)
    )
      throw new AppError('Selecciona un apartado válido.')
    if (report.attachments.length >= 40) throw new AppError('El informe ya contiene 40 archivos.')
    return enqueueJob(ctx, report, [], input.image)
  }
  if ((await listJobs(ctx, report.id)).some((j) => ['queued', 'running'].includes(j.status)))
    throw new AppError('Espera a que termine la generación antes de editar el informe.', 409)
  if (input.action === 'details') {
    report.details = input.details
    report.sections = report.sections.map((s) => ({ ...s, reviewed: false }))
  }
  if (input.action === 'section') {
    const definition = report.template.sections.find((s) => s.id === input.section.id)
    if (!definition) throw new AppError('Apartado no encontrado.')
    if (input.section.sourceIds.some((source) => !report.attachments.some((a) => a.id === source)))
      throw new AppError('Referencia de origen no válida.')
    const section = { ...input.section, title: definition.title }
    report.sections = [...report.sections.filter((s) => s.id !== section.id), section]
  }
  if (input.action === 'attachment') {
    const existing = report.attachments.find((a) => a.id === input.attachment.id)
    if (!existing) throw new AppError('Archivo no encontrado.', 404)
    const { sectionId, caption, purpose, includeInPublication } = input.attachment
    if (sectionId && !report.template.sections.some((s) => s.id === sectionId))
      throw new AppError('Selecciona un apartado válido.')
    report.attachments = report.attachments.map((a) =>
      a.id === existing.id ? { ...existing, sectionId, caption, purpose, includeInPublication } : a,
    )
    report.sections = report.sections.map((s) => ({ ...s, reviewed: false }))
  }
  return saveReport(ctx, report, report.version)
}
export async function envelope(ctx: Context, id: string) {
  const report = await getReport(ctx, id)
  return {
    report,
    jobs: await listJobs(ctx, id),
    assetUrls: await assetUrls(ctx, report),
    deliveries: await listDeliveries(ctx, id),
  }
}
export async function workspaceRequest(request: Request): Promise<Response> {
  try {
    const result = await dispatch(request)
    return result instanceof Response
      ? result
      : Response.json(result, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return apiError(error)
  }
}
