import { defineAccessControl } from '@doscientos/auth-core'

export const access = defineAccessControl({
  owner: ['reports.read', 'reports.edit', 'reports.publish', 'templates.edit'],
  reviewer: ['reports.read', 'reports.edit', 'reports.publish', 'templates.edit'],
  editor: ['reports.read', 'reports.edit'],
  reader: ['reports.read'],
} as const)
export type WorkspaceRole = keyof typeof access.roles
export function workspaceRole(value: string): WorkspaceRole {
  if (value === 'owner' || value === 'reviewer' || value === 'editor') return value
  return 'reader'
}
export const accessContext = (role: string) => ({ role: workspaceRole(role), permissions: [] })
