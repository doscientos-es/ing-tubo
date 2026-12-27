import { createFileRoute } from '@tanstack/react-router'

import { TemplatePage } from '@/features/reports'
export const Route = createFileRoute('/_workspace/plantilla')({ component: TemplatePage })
