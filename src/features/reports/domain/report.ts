import { z } from 'zod'

export const sectionDefinitionSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,60}$/),
  title: z.string().min(1).max(160),
  instructions: z.string().min(1).max(4000),
  layout: z.enum(['text', 'illustrated', 'table']),
  required: z.boolean(),
})
export const templateSchema = z
  .object({
    id: z.string().uuid(),
    version: z.number().int().positive(),
    name: z.string().min(1).max(160),
    description: z.string().max(800),
    sections: z.array(sectionDefinitionSchema).min(1).max(30),
  })
  .superRefine((value, ctx) => {
    if (new Set(value.sections.map((s) => s.id)).size !== value.sections.length)
      ctx.addIssue({ code: 'custom', message: 'Los apartados necesitan identificadores únicos.' })
  })
export const blockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text: z.string().max(16000) }),
  z.object({ type: z.literal('list'), items: z.array(z.string().max(2000)).max(40) }),
  z.object({
    type: z.literal('table'),
    columns: z.array(z.string().max(160)).min(1).max(8),
    rows: z.array(z.array(z.string().max(1200)).max(8)).max(80),
  }),
])
export const sectionSchema = z.object({
  id: z.string(),
  title: z.string().max(160),
  blocks: z.array(blockSchema).max(60),
  sourceIds: z.array(z.string().uuid()).max(40),
  warnings: z.array(z.string().max(1000)).max(30),
  reviewed: z.boolean(),
  origin: z.enum(['manual', 'ai', 'example']),
})
export const detailsSchema = z.object({
  title: z.string().trim().min(3, 'Indica el nombre de la obra.').max(180),
  reference: z.string().trim().min(2, 'Indica una referencia.').max(60),
  client: z.string().trim().min(2, 'Indica el cliente.').max(180),
  location: z.string().trim().min(3, 'Indica el emplazamiento.').max(300),
  description: z
    .string()
    .trim()
    .min(20, 'Describe la intervención con al menos 20 caracteres.')
    .max(20000),
  scaffold: z.string().max(180).default('Multidireccional'),
  height: z.string().max(80).default(''),
  length: z.string().max(80).default(''),
  observations: z.string().max(10000).default(''),
  technician: z.string().max(180).default(''),
})
export const attachmentSchema = z.object({
  id: z.string().uuid(),
  name: z.string().max(240),
  mime: z.string(),
  size: z.number().int().nonnegative(),
  path: z.string(),
  sectionId: z.string(),
  caption: z.string().max(1000),
  purpose: z.enum(['photo', 'drawing', 'calculation', 'reference']),
  includeInPublication: z.boolean(),
  origin: z.literal('ai').optional(),
})
export const imageRequestSchema = z.object({
  prompt: z.string().trim().max(3000).default(''),
  baseImageId: z.string().uuid().nullable().default(null),
  sourceIds: z.array(z.string().uuid()).max(8).default([]),
  sectionId: z.string().default(''),
  aspect: z.enum(['landscape', 'portrait', 'square']).default('landscape'),
})
export type ImageRequest = z.infer<typeof imageRequestSchema>
export const reportSchema = z.object({
  id: z.string().uuid(),
  version: z.number().int().positive(),
  details: detailsSchema,
  template: templateSchema,
  sections: z.array(sectionSchema).max(30),
  attachments: z.array(attachmentSchema).max(40),
  createdAt: z.string(),
  updatedAt: z.string(),
  publication: z
    .object({ token: z.string().uuid(), version: z.number(), publishedAt: z.string() })
    .nullable(),
  lastGenerationId: z.string().uuid().optional(),
})
export const jobSchema = z.object({
  id: z.string().uuid(),
  reportId: z.string().uuid(),
  kind: z.enum(['text', 'image']).default('text'),
  image: imageRequestSchema.optional(),
  responseId: z.string().optional(),
  imageResult: attachmentSchema.optional(),
  expectedVersion: z.number(),
  sectionIds: z.array(z.string()),
  status: z.enum(['queued', 'running', 'completed', 'failed']),
  completed: z.number(),
  total: z.number(),
  error: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  extraction: z.string().nullable().default(null),
  results: z.array(sectionSchema).default([]),
})
export type Report = z.infer<typeof reportSchema>
export type ReportDetails = z.infer<typeof detailsSchema>
export type ReportSection = z.infer<typeof sectionSchema>
export type Attachment = z.infer<typeof attachmentSchema>
export type Template = z.infer<typeof templateSchema>
export type GenerationJob = z.infer<typeof jobSchema>
export type Publication = { report: Report; attachments: Attachment[] }

export function publicationIssues(report: Report): string[] {
  const issues: string[] = []
  if (!report.details.technician.trim())
    issues.push('Indica el técnico responsable en los datos de la obra.')
  for (const definition of report.template.sections) {
    const section = report.sections.find((s) => s.id === definition.id)
    const hasContent = section?.blocks.some((block) =>
      block.type === 'paragraph'
        ? Boolean(block.text.trim())
        : block.type === 'list'
          ? block.items.some((item) => item.trim())
          : block.rows.some((row) => row.some((cell) => cell.trim())),
    )
    if (definition.required && !hasContent) issues.push(`Completa «${definition.title}».`)
    if (section && !section.reviewed) issues.push(`Revisa «${definition.title}».`)
    if (section?.warnings.length) issues.push(`Resuelve los pendientes de «${definition.title}».`)
  }
  for (const file of report.attachments) {
    if (file.includeInPublication && !report.template.sections.some((s) => s.id === file.sectionId))
      issues.push(`Asigna «${file.name}» a un apartado.`)
  }
  return issues
}
export function createReport(
  details: ReportDetails,
  template: Template,
  id: string,
  now: string,
): Report {
  return {
    id,
    version: 1,
    details,
    template: structuredClone(template),
    sections: [],
    attachments: [],
    createdAt: now,
    updatedAt: now,
    publication: null,
  }
}
export function publicationSnapshot(report: Report): Report {
  const copy = structuredClone(report)
  copy.attachments = copy.attachments.filter((a) => a.includeInPublication)
  copy.details.description = 'Documento publicado para consulta y revisión.'
  copy.details.observations = ''
  copy.template.sections = copy.template.sections.map((s) => ({
    ...s,
    instructions: 'Contenido de la versión publicada.',
  }))
  copy.sections = copy.sections.map((s) => ({ ...s, sourceIds: [], warnings: [] }))
  delete copy.lastGenerationId
  return copy
}
