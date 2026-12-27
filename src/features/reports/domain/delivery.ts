import { z } from 'zod'

export const deliveryInputSchema = z.object({
  deliveryId: z.string().uuid(),
  publicationToken: z.string().uuid(),
  to: z.array(z.string().trim().email()).min(1).max(5),
  subject: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((value) => !/[\r\n]/.test(value), 'Revisa el asunto.'),
  message: z.string().max(4000),
})
export type DeliveryInput = z.infer<typeof deliveryInputSchema>
export type ReportDelivery = {
  id: string
  to: string[]
  subject: string
  status: 'queued' | 'sent' | 'failed' | 'unknown'
  createdAt: string
}
