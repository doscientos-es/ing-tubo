import { createSupabaseServerAuth } from '@doscientos/auth-supabase/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { access, accessContext } from '@/shared/lib/access'

import { AppError, config } from './config'

export type Context = {
  test: boolean
  organizationId: string
  userId: string
  role: string
  db: SupabaseClient | null
}
export function database(ctx: Context): SupabaseClient {
  if (!ctx.db) throw new AppError('La base de datos no está disponible.', 503)
  return ctx.db
}
export const testOrganization = '82124b59-e16d-4c12-b9a0-06083e4ae882'
export function adminClient() {
  const env = config()
  if (!env.url || !env.serviceKey)
    throw new AppError('Falta la configuración de servidor de Supabase.', 503)
  return createClient(env.url, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
export async function contextFor(request: Request): Promise<Context> {
  const env = config()
  if (env.test)
    return {
      test: true,
      organizationId: testOrganization,
      userId: testOrganization,
      role: 'owner',
      db: null,
    }
  if (!env.url || !env.key)
    throw new AppError('El espacio de trabajo aún no está configurado.', 503)
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new AppError('Inicia sesión para continuar.', 401)
  const db = createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  let user
  try {
    user = await createSupabaseServerAuth(db).requireUser(token)
  } catch {
    throw new AppError('Tu sesión ha caducado. Vuelve a entrar.', 401)
  }
  const { data, error } = await db
    .from('memberships')
    .select('organization_id,role')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(2)
  if (error || data?.length !== 1)
    throw new AppError('No tienes acceso a este espacio de trabajo.', 403)
  const member = data[0] as { organization_id: string; role: string }
  return {
    test: false,
    organizationId: member.organization_id,
    userId: user.id,
    role: member.role,
    db,
  }
}
export function requireEditor(context: Context) {
  if (!access.can(accessContext(context.role), 'reports.edit'))
    throw new AppError('No tienes permiso para modificar informes.', 403)
}
export function requirePublisher(context: Context) {
  if (!access.can(accessContext(context.role), 'reports.publish'))
    throw new AppError('La publicación requiere un responsable de revisión.', 403)
}
