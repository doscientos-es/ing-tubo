import { createFileRoute } from '@tanstack/react-router'

import { RecoveryPage } from '@/features/reports'
export const Route = createFileRoute('/recuperar')({ ssr: false, component: RecoveryPage })
