import type { DeliveryInput, ReportDelivery } from '../../domain/delivery'
import { reportEmail } from '../../domain/email-markup'
import type { Report } from '../../domain/report'
import { AppError, config } from './config'
import { adminClient, database, requirePublisher, type Context } from './context'
import { readPublication } from './publication'
import { testTransaction } from './test-store'

export async function listDeliveries(ctx: Context, reportId: string): Promise<ReportDelivery[]> {
  if (!['owner', 'reviewer'].includes(ctx.role)) return []
  if (ctx.test)
    return testTransaction((s) =>
      s.deliveries.filter((d) => d.reportId === reportId).map((d) => d.delivery),
    )
  const { data, error } = await database(ctx)
    .from('report_deliveries')
    .select('id,payload,status,created_at')
    .eq('report_id', reportId)
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) throw error
  return (data ?? []).map((row) => ({
    id: row.id,
    to: row.payload.to,
    subject: row.payload.subject,
    status: row.status,
    createdAt: row.created_at,
  }))
}
export async function sendReportEmail(
  ctx: Context,
  report: Report,
  input: DeliveryInput,
): Promise<ReportDelivery> {
  requirePublisher(ctx)
  if (!report.publication || report.publication.token !== input.publicationToken)
    throw new AppError('Publica el informe antes de enviarlo.', 409)
  const publication = await readPublication(input.publicationToken)
  if (publication.ctx.organizationId !== ctx.organizationId || publication.report.id !== report.id)
    throw new AppError('Publicación no disponible.', 404)
  const payload = {
    ...input,
    to: [...new Set(input.to.map((email) => email.toLowerCase()))].sort(),
  }
  const createdAt = new Date().toISOString()
  const delivery: ReportDelivery = {
    id: input.deliveryId,
    to: payload.to,
    subject: payload.subject,
    status: 'queued',
    createdAt,
  }
  if (ctx.test)
    return testTransaction((s) => {
      const previous = s.deliveries.find((d) => d.delivery.id === input.deliveryId)
      if (previous) {
        if (JSON.stringify(previous.payload) !== JSON.stringify(payload))
          throw new AppError('Este envío ya tiene otro contenido.', 409)
        return previous.delivery
      }
      delivery.status = 'sent'
      s.deliveries.push({ reportId: report.id, payload, delivery })
      return delivery
    })
  if (!config().email) throw new AppError('El envío por correo no está configurado.', 503)
  const db = adminClient()
  const existing = await db
    .from('report_deliveries')
    .select('*')
    .eq('id', input.deliveryId)
    .eq('organization_id', ctx.organizationId)
    .maybeSingle()
  if (existing.error) throw existing.error
  if (existing.data) {
    if (
      existing.data.report_id !== report.id ||
      JSON.stringify(existing.data.payload) !== JSON.stringify(payload)
    ) {
      // JSONB key order is not preserved; compare individual normalized fields below.
      const previous = existing.data.payload as DeliveryInput
      if (
        existing.data.report_id !== report.id ||
        previous.deliveryId !== payload.deliveryId ||
        previous.publicationToken !== payload.publicationToken ||
        previous.subject !== payload.subject ||
        previous.message !== payload.message ||
        JSON.stringify(previous.to) !== JSON.stringify(payload.to)
      )
        throw new AppError('Este envío ya tiene otro contenido.', 409)
    }
    if (existing.data.status === 'sent')
      return { ...delivery, createdAt: existing.data.created_at, status: 'sent' }
    if (Date.now() - Date.parse(existing.data.created_at) > 23 * 60 * 60 * 1000)
      throw new AppError('Comprueba el estado del correo antes de iniciar otro envío.', 409)
  } else {
    const recent = await db
      .from('report_deliveries')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', ctx.organizationId)
      .gte('created_at', new Date(Date.now() - 15 * 60 * 1000).toISOString())
    if (recent.error) throw recent.error
    if ((recent.count ?? 0) >= 10)
      throw new AppError('Se ha alcanzado el límite temporal de envíos. Inténtalo más tarde.', 429)
    const inserted = await db.from('report_deliveries').insert({
      id: input.deliveryId,
      organization_id: ctx.organizationId,
      report_id: report.id,
      publication_token: input.publicationToken,
      created_by: ctx.userId,
      payload,
      status: 'queued',
    })
    if (inserted.error)
      throw new AppError('El envío ya está en curso. Vuelve a consultar su estado.', 409)
  }
  const url = `${config().origin}/informe/${input.publicationToken}`
  const body = reportEmail({
    title: publication.report.details.title,
    reference: publication.report.details.reference,
    revision: publication.report.version,
    message: input.message,
    url,
  })
  let status: ReportDelivery['status'] = 'unknown'
  let providerId: string | null = null
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `ing-tubo/${input.deliveryId}`,
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL,
        to: payload.to,
        subject: payload.subject,
        ...body,
      }),
      signal: AbortSignal.timeout(30000),
    })
    if (response.ok) {
      const result = (await response.json()) as { id?: string }
      providerId = result.id ?? null
      status = providerId ? 'sent' : 'unknown'
    } else status = 'failed'
  } catch {
    status = 'unknown'
  }
  const saved = await db
    .from('report_deliveries')
    .update({ status, provider_id: providerId, updated_at: new Date().toISOString() })
    .eq('id', input.deliveryId)
    .eq('organization_id', ctx.organizationId)
  if (saved.error)
    throw new AppError('No se pudo confirmar el estado. Reintenta este mismo envío.', 502)
  if (status !== 'sent')
    throw new AppError(
      status === 'unknown'
        ? 'El proveedor no ha confirmado el envío. Reintenta sin cambiar el contenido para evitar duplicados.'
        : 'El servicio de correo ha rechazado el envío. Revisa la configuración y el destinatario.',
      502,
    )
  return { ...delivery, status }
}
