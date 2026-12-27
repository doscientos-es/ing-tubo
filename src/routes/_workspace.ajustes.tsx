import { createFileRoute } from '@tanstack/react-router'

import { SettingsPage } from '@/features/reports'
export const Route = createFileRoute('/_workspace/ajustes')({ component: SettingsPage })
