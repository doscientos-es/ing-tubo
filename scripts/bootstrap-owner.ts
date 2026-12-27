import { createClient } from '@supabase/supabase-js'

const email = process.argv[2]
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw new Error('Indica el correo del propietario como argumento.')
const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Configura Supabase en el entorno de servidor.')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const existing = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
if (existing.error) throw new Error('No se pudieron consultar las cuentas de acceso.')
let user = existing.data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())
if (!user) {
  // No password is generated or printed, and no email is sent. The owner chooses it through recovery.
  const created = await db.auth.admin.createUser({ email, email_confirm: true })
  if (created.error) throw new Error('No se pudo crear el acceso del propietario.')
  user = created.data.user
}
const organization = await db.from('organizations').select('id').eq('name', 'Ing-Tubo').single()
if (organization.error || !organization.data)
  throw new Error('No se encontró la organización Ing-Tubo.')
const membership = await db.from('memberships').upsert({
  organization_id: organization.data.id,
  user_id: user.id,
  role: 'owner',
  status: 'active',
})
if (membership.error) throw new Error('No se pudo asignar el acceso al espacio.')
process.stdout.write(
  'Acceso del propietario preparado. Puede elegir su contraseña desde la recuperación de acceso.\n',
)
