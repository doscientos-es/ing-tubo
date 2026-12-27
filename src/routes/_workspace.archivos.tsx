import { createFileRoute } from '@tanstack/react-router'

import { ResourcesPage } from '@/features/reports'
export const Route = createFileRoute('/_workspace/archivos')({ component: ResourcesPage })
