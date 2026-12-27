import { createSupabaseBrowserAuth } from '@doscientos/auth-supabase/browser'

export type RuntimeConfig = {
  test: boolean
  ai: boolean
  imageAi: boolean
  email: boolean
  supabaseUrl: string
  supabaseKey: string
}
let runtime: RuntimeConfig | undefined
let instance: ReturnType<typeof createSupabaseBrowserAuth> | undefined
export async function getConfig(): Promise<RuntimeConfig> {
  if (runtime) return runtime
  const response = await fetch('/api/config', { cache: 'no-store' })
  if (!response.ok) throw new Error('No se pudo cargar la configuración del espacio de trabajo.')
  runtime = (await response.json()) as RuntimeConfig
  return runtime
}
export async function getAuth() {
  const config = await getConfig()
  if (!config.supabaseUrl || !config.supabaseKey)
    throw new Error('Falta configurar Supabase para iniciar sesión.')
  instance ??= createSupabaseBrowserAuth({
    url: config.supabaseUrl,
    publishableKey: config.supabaseKey,
    storageKey: 'ing-tubo-auth',
  })
  return instance
}
export async function authorizationHeaders(): Promise<Record<string, string>> {
  if ((await getConfig()).test) return {}
  const token = await (await getAuth()).auth.getAccessToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}
export async function checkedResponse(response: Response) {
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? 'No se pudo completar la operación. Vuelve a intentarlo.')
  }
  return response
}
export async function apiRequest<T>(input: unknown, signal?: AbortSignal): Promise<T> {
  const response = await checkedResponse(
    await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authorizationHeaders()) },
      body: JSON.stringify(input),
      signal: signal ?? null,
    }),
  )
  return response.json() as Promise<T>
}
export async function downloadPdf(id: string) {
  const response = await checkedResponse(
    await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authorizationHeaders()) },
      body: JSON.stringify({ action: 'pdf', id }),
    }),
  )
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = `informe-${id.slice(0, 8)}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
