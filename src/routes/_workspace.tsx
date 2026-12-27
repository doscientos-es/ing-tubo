import { createFileRoute } from '@tanstack/react-router'

import { WorkspaceLayout } from '@/features/reports'
export const Route = createFileRoute('/_workspace')({ ssr: false, component: WorkspaceLayout })
