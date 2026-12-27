import { z } from 'zod'

import { deliveryInputSchema, type ReportDelivery } from '../domain/delivery'
import {
  attachmentSchema,
  detailsSchema,
  imageRequestSchema,
  sectionSchema,
  templateSchema,
  type GenerationJob,
  type Report,
  type Template,
} from '../domain/report'

const id = z.string().uuid()
const version = z.number().int().positive()
export const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }),
  z.object({ action: z.literal('get'), id }),
  z.object({ action: z.literal('create'), details: detailsSchema }),
  z.object({ action: z.literal('details'), id, version, details: detailsSchema }),
  z.object({ action: z.literal('section'), id, version, section: sectionSchema }),
  z.object({ action: z.literal('attachment'), id, version, attachment: attachmentSchema }),
  z.object({ action: z.literal('generate-image'), id, version, image: imageRequestSchema }),
  z.object({ action: z.literal('send-email'), id, version, delivery: deliveryInputSchema }),
  z.object({
    action: z.literal('generate'),
    id,
    version,
    sectionIds: z.array(z.string()).min(1).max(30),
  }),
  z.object({ action: z.literal('publish'), id, version }),
  z.object({ action: z.literal('revoke'), id, version }),
  z.object({ action: z.literal('pdf'), id }),
  z.object({ action: z.literal('template') }),
  z.object({ action: z.literal('save-template'), template: templateSchema }),
  z.object({ action: z.literal('example') }),
])
export type Action = z.infer<typeof actionSchema>
export type AppConfig = {
  test: boolean
  ai: boolean
  imageAi: boolean
  email: boolean
  supabaseUrl: string
  supabaseKey: string
}
export type ReportEnvelope = {
  report: Report
  jobs: GenerationJob[]
  assetUrls: Record<string, string>
  deliveries?: ReportDelivery[]
}
export type Workspace = { reports: Report[]; template: Template }
