import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

export const getPublicMetadata = createServerFn({ method: 'GET' })
  .validator(z.string().max(80))
  .handler(async ({ data }) => {
    const { publicationMetadata } = await import('./server/og')
    try {
      return await publicationMetadata(data)
    } catch {
      return null
    }
  })
