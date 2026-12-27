import { queryOptions } from '@tanstack/react-query'

import { apiRequest } from '@/shared/lib/client'

import type { Template } from '../domain/report'
import type { ReportEnvelope, Workspace } from './contracts'

export const workspaceQuery = (identity: string) =>
  queryOptions({
    queryKey: ['workspace', identity],
    queryFn: ({ signal }) => apiRequest<Workspace>({ action: 'list' }, signal),
    staleTime: 15000,
  })
export const reportQuery = (id: string, identity: string) =>
  queryOptions({
    queryKey: ['report', identity, id],
    queryFn: ({ signal }) => apiRequest<ReportEnvelope>({ action: 'get', id }, signal),
    staleTime: 0,
    refetchInterval: 3000,
  })
export const templateQuery = (identity: string) =>
  queryOptions({
    queryKey: ['template', identity],
    queryFn: ({ signal }) => apiRequest<Template>({ action: 'template' }, signal),
    staleTime: 15000,
  })
