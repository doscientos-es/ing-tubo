import { createFileRoute, notFound } from '@tanstack/react-router'

import { PublicReportPage } from '@/features/reports'
import { getPublicMetadata } from '@/features/reports/infrastructure/public-metadata'
export const Route = createFileRoute('/informe/$token')({
  ssr: 'data-only',
  loader: async ({ params }) => {
    const metadata = await getPublicMetadata({ data: params.token })
    if (!metadata) throw notFound()
    return metadata
  },
  head: ({ loaderData: meta }) =>
    meta
      ? {
          meta: [
            { title: meta.title },
            { name: 'description', content: meta.description },
            { property: 'og:site_name', content: 'ING-TUBO' },
            { property: 'og:locale', content: 'es_ES' },
            { property: 'og:type', content: 'article' },
            { property: 'og:title', content: meta.title },
            { property: 'og:description', content: meta.description },
            { property: 'og:url', content: meta.url },
            { property: 'og:image', content: meta.image },
            { property: 'og:image:type', content: 'image/png' },
            { property: 'og:image:width', content: '1200' },
            { property: 'og:image:height', content: '630' },
            { property: 'og:image:alt', content: meta.imageAlt },
            { name: 'twitter:card', content: 'summary_large_image' },
            { name: 'twitter:title', content: meta.title },
            { name: 'twitter:description', content: meta.description },
            { name: 'twitter:image', content: meta.image },
            { name: 'twitter:image:alt', content: meta.imageAlt },
          ],
          links: [{ rel: 'canonical', href: meta.url }],
        }
      : {},
  component: PublicRoute,
})

function PublicRoute() {
  return <PublicReportPage token={Route.useParams().token} />
}
