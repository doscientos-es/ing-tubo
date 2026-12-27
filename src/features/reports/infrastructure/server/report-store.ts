import { reportSchema, templateSchema, type Report, type Template } from '../../domain/report'
import { initialTemplate } from '../../domain/template'
import { AppError } from './config'
import { database, type Context } from './context'
import { testTransaction } from './test-store'

export async function listReports(ctx: Context): Promise<Report[]> {
  if (ctx.test) return testTransaction((s) => s.reports)
  const { data, error } = await database(ctx)
    .from('reports')
    .select('data')
    .eq('organization_id', ctx.organizationId)
    .order('updated_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return (data ?? []).map((r) => reportSchema.parse(r.data))
}
export async function getReport(ctx: Context, id: string): Promise<Report> {
  if (ctx.test)
    return testTransaction((s) => {
      const report = s.reports.find((r) => r.id === id)
      if (!report) throw new AppError('Informe no encontrado.', 404)
      return report
    })
  const { data, error } = await database(ctx)
    .from('reports')
    .select('data')
    .eq('id', id)
    .eq('organization_id', ctx.organizationId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new AppError('Informe no encontrado.', 404)
  return reportSchema.parse(data.data)
}
export async function insertReport(ctx: Context, report: Report) {
  if (ctx.test)
    return testTransaction((s) => {
      s.reports.unshift(report)
      return report
    })
  const { error } = await database(ctx).from('reports').insert({
    id: report.id,
    organization_id: ctx.organizationId,
    data: report,
    version: report.version,
    created_by: ctx.userId,
  })
  if (error) throw error
  return report
}
export async function saveReport(ctx: Context, report: Report, expected: number): Promise<Report> {
  const next = reportSchema.parse({
    ...report,
    version: expected + 1,
    updatedAt: new Date().toISOString(),
  })
  if (ctx.test)
    return testTransaction((s) => {
      const index = s.reports.findIndex((r) => r.id === report.id)
      if (s.reports[index]?.version !== expected)
        throw new AppError(
          'El informe ha cambiado. Recárgalo antes de guardar para conservar las últimas modificaciones.',
          409,
        )
      s.reports[index] = next
      return next
    })
  const { data, error } = await database(ctx).rpc('save_report', {
    report_id: report.id,
    expected_version: expected,
    next_data: next,
  })
  if (error)
    throw new AppError(
      'No se pudo guardar. Puede haber otra versión más reciente; recarga el informe.',
      409,
    )
  return reportSchema.parse(data)
}
export async function getTemplate(ctx: Context): Promise<Template> {
  if (ctx.test) return testTransaction((s) => s.template)
  const { data, error } = await database(ctx)
    .from('templates')
    .select('data')
    .eq('organization_id', ctx.organizationId)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data ? templateSchema.parse(data.data) : structuredClone(initialTemplate)
}
export async function saveTemplate(ctx: Context, template: Template): Promise<Template> {
  const current = await getTemplate(ctx)
  if (current.version !== template.version)
    throw new AppError('La plantilla ha cambiado. Recarga antes de guardar.', 409)
  const next = { ...template, version: current.version + 1 }
  if (ctx.test)
    return testTransaction((s) => {
      if (s.template.version !== current.version) throw new AppError('Conflicto de plantilla.', 409)
      s.template = next
      return next
    })
  const { error } = await database(ctx)
    .from('templates')
    .insert({ organization_id: ctx.organizationId, version: next.version, data: next })
  if (error)
    throw new AppError('No se pudo guardar la plantilla. Recarga y vuelve a intentarlo.', 409)
  return next
}
