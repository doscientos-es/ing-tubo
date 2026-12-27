import { randomUUID } from 'node:crypto'

import {
  publicationIssues,
  publicationSnapshot,
  reportSchema,
  type Report,
} from '../../domain/report'
import { config, AppError } from './config'
import { database, adminClient, testOrganization, requirePublisher, type Context } from './context'
import { testTransaction } from './test-store'

export async function publishReport(ctx: Context, report: Report) {
  requirePublisher(ctx)
  const issues = publicationIssues(report)
  if (issues.length) throw new AppError(issues[0] ?? 'Revisa el informe antes de publicar.')
  const token = report.publication?.token ?? randomUUID()
  const now = new Date().toISOString()
  const next = {
    ...report,
    version: report.version + 1,
    updatedAt: now,
    publication: { token, version: report.version + 1, publishedAt: now },
  }
  const snapshot = publicationSnapshot(next)
  if (ctx.test)
    return testTransaction((s) => {
      const index = s.reports.findIndex((r) => r.id === report.id)
      if (s.reports[index]?.version !== report.version)
        throw new AppError('Hay cambios nuevos. Recarga antes de publicar.', 409)
      s.reports[index] = next
      s.publications = s.publications.filter((p) => p.token !== token)
      s.publications.push({ token, report: snapshot, active: true })
      return next
    })
  const { data, error } = await database(ctx).rpc('publish_report', {
    report_id: report.id,
    expected_version: report.version,
    next_data: next,
    snapshot_data: snapshot,
    share_token: token,
  })
  if (error)
    throw new AppError('No se pudo publicar. Recarga el informe y comprueba su revisión.', 409)
  return reportSchema.parse(data)
}
export async function revokePublication(ctx: Context, report: Report) {
  requirePublisher(ctx)
  if (ctx.test)
    return testTransaction((s) => {
      const index = s.reports.findIndex((r) => r.id === report.id)
      if (s.reports[index]?.version !== report.version)
        throw new AppError('Hay cambios nuevos. Recarga el informe.', 409)
      const next = {
        ...report,
        version: report.version + 1,
        publication: null,
        updatedAt: new Date().toISOString(),
      }
      s.publications = s.publications.filter((p) => p.report.id !== report.id)
      s.reports[index] = next
      return next
    })
  const { data, error } = await database(ctx).rpc('revoke_report_publication', {
    report_id: report.id,
    expected_version: report.version,
  })
  if (error) throw error
  return reportSchema.parse(data)
}
export async function readPublication(token: string): Promise<{ report: Report; ctx: Context }> {
  if (!/^[0-9a-f-]{36}$/.test(token)) throw new AppError('Este enlace no está disponible.', 404)
  if (config().test)
    return testTransaction((s) => {
      const publication = s.publications.find((p) => p.token === token && p.active)
      if (!publication) throw new AppError('Este enlace ha caducado o no está disponible.', 404)
      return {
        report: publication.report,
        ctx: {
          test: true,
          organizationId: testOrganization,
          userId: '',
          role: 'reader',
          db: null,
        },
      }
    })
  const db = adminClient()
  const { data, error } = await db
    .from('publications')
    .select('snapshot,organization_id')
    .eq('token', token)
    .eq('active', true)
    .maybeSingle()
  if (error || !data) throw new AppError('Este enlace ha caducado o no está disponible.', 404)
  return {
    report: reportSchema.parse(data.snapshot),
    ctx: {
      test: false,
      organizationId: String(data.organization_id),
      userId: '',
      role: 'reader',
      db,
    },
  }
}
