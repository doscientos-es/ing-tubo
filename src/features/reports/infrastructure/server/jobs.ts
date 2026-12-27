import { randomUUID } from 'node:crypto'

import { jobSchema, type GenerationJob, type Report, type ImageRequest } from '../../domain/report'
import { config, AppError } from './config'
import { database, adminClient, testOrganization, type Context } from './context'
import { testTransaction } from './test-store'

export async function enqueueJob(
  ctx: Context,
  report: Report,
  sectionIds: string[],
  image?: ImageRequest,
): Promise<GenerationJob> {
  if (!(image ? config().imageAi : config().ai) && !ctx.test)
    throw new AppError(
      'Configura el proveedor y el modelo de IA antes de generar. Puedes editar los apartados manualmente.',
      503,
    )
  const now = new Date().toISOString()
  const job: GenerationJob = {
    id: randomUUID(),
    reportId: report.id,
    kind: image ? 'image' : 'text',
    ...(image ? { image } : {}),
    expectedVersion: report.version,
    sectionIds,
    status: 'queued',
    completed: 0,
    total: image ? 1 : sectionIds.length,
    error: null,
    createdAt: now,
    updatedAt: now,
    extraction: null,
    results: [],
  }
  if (ctx.test)
    return testTransaction((s) => {
      if (s.jobs.some((j) => j.reportId === report.id && ['queued', 'running'].includes(j.status)))
        throw new AppError('Ya hay una generación en curso para este informe.', 409)
      s.jobs.push(job)
      return job
    })
  const { error } = await database(ctx).from('generation_jobs').insert({
    id: job.id,
    report_id: report.id,
    organization_id: ctx.organizationId,
    data: job,
    status: job.status,
    created_by: ctx.userId,
  })
  if (error) throw new AppError('Ya hay una generación en curso o no se pudo iniciar.', 409)
  return job
}
export async function listJobs(ctx: Context, reportId: string): Promise<GenerationJob[]> {
  if (ctx.test)
    return testTransaction((s) =>
      s.jobs
        .filter((j) => j.reportId === reportId)
        .slice(-8)
        .reverse(),
    )
  const { data, error } = await database(ctx)
    .from('generation_jobs')
    .select('data')
    .eq('report_id', reportId)
    .order('created_at', { ascending: false })
    .limit(8)
  if (error) throw error
  return (data ?? []).map((j) => jobSchema.parse(j.data))
}
export async function claimJob(): Promise<{ job: GenerationJob; ctx: Context } | null> {
  const now = new Date().toISOString()
  if (config().test)
    return testTransaction((s) => {
      const job = s.jobs.find(
        (j) =>
          j.status === 'queued' ||
          (j.status === 'running' && Date.parse(j.updatedAt) < Date.now() - 300000),
      )
      if (!job) return null
      job.status = 'running'
      job.updatedAt = now
      return {
        job,
        ctx: {
          test: true,
          organizationId: testOrganization,
          userId: '',
          role: 'owner',
          db: null,
        },
      }
    })
  const db = adminClient()
  const { data, error } = await db.rpc('claim_report_job')
  if (error) throw error
  if (!data) return null
  const row = data as { data: unknown; organization_id: string }
  return {
    job: jobSchema.parse(row.data),
    ctx: { test: false, organizationId: row.organization_id, userId: '', role: 'owner', db },
  }
}
export async function updateJob(ctx: Context, job: GenerationJob) {
  job.updatedAt = new Date().toISOString()
  if (ctx.test)
    return testTransaction((s) => {
      const i = s.jobs.findIndex((j) => j.id === job.id)
      if (i >= 0) s.jobs[i] = job
    })
  const { error } = await database(ctx)
    .from('generation_jobs')
    .update({ data: job, status: job.status, updated_at: job.updatedAt })
    .eq('id', job.id)
  if (error) throw error
}
