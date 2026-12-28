import { createFileRoute } from '@tanstack/react-router'

import { ProductUpdatesFeed, productUpdates } from '@/features/product-updates'
import { SettingsPage } from '@/features/reports'
import { useSession } from '@/shared/lib/session'

export const Route = createFileRoute('/_workspace/ajustes')({
  validateSearch: (search: Record<string, unknown>): { tab?: 'novedades' } =>
    search['tab'] === 'novedades' ? { tab: 'novedades' } : {},
  component: SettingsRoute,
})

function SettingsRoute() {
  const { tab } = Route.useSearch()
  const { userId } = useSession()
  return tab === 'novedades' ? (
    <ProductUpdatesFeed entries={productUpdates} scope="ing-tubo" viewerId={userId} />
  ) : (
    <SettingsPage />
  )
}
