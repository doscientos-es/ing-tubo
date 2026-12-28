import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

import { workspaceRole, type WorkspaceRole } from './access'
import { getAuth, getConfig, type RuntimeConfig } from './client'

type SessionState = {
  config?: RuntimeConfig
  email: string | null
  userId: string | null
  loading: boolean
  error: string | null
  role: WorkspaceRole
  refresh: () => void
}
const SessionContext = createContext<SessionState>({
  email: null,
  userId: null,
  loading: true,
  error: null,
  role: 'reader',
  refresh: () => undefined,
})
export const useSession = () => useContext(SessionContext)
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<SessionState, 'refresh'>>({
    email: null,
    userId: null,
    loading: true,
    error: null,
    role: 'reader',
  })
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    let identityRevision = 0
    async function identify(
      email: string | null,
      userId: string | null,
      token: string | null,
      config: RuntimeConfig,
    ) {
      const current = ++identityRevision
      if (!email || !userId || !token) {
        if (active)
          setState({
            config,
            email: null,
            userId: null,
            role: 'reader',
            loading: false,
            error: null,
          })
        return
      }
      try {
        const response = await fetch('/api/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        })
        if (!response.ok)
          throw new Error(
            'Tu cuenta no tiene acceso a este espacio. Contacta con el administrador.',
          )
        const data = (await response.json()) as { role: string }
        if (active && current === identityRevision)
          setState({
            config,
            email,
            userId,
            role: workspaceRole(data.role),
            loading: false,
            error: null,
          })
      } catch (error) {
        if (active && current === identityRevision)
          setState({
            config,
            email: null,
            userId: null,
            role: 'reader',
            loading: false,
            error: error instanceof Error ? error.message : 'No se pudo comprobar el acceso.',
          })
      }
    }
    void (async () => {
      try {
        const config = await getConfig()
        if (config.test) {
          if (active)
            setState({
              config,
              email: 'Ing-Tubo',
              userId: 'test-user',
              role: 'owner',
              loading: false,
              error: null,
            })
          return
        }
        const { auth } = await getAuth()
        const session = await auth.getSession()
        await identify(
          session?.user.email ?? null,
          session?.user.id ?? null,
          session?.accessToken ?? null,
          config,
        )
        unsubscribe = auth.onAuthStateChange((next) => {
          queueMicrotask(() => {
            void identify(
              next?.user.email ?? null,
              next?.user.id ?? null,
              next?.accessToken ?? null,
              config,
            )
          })
        })
      } catch (error) {
        if (active)
          setState({
            email: null,
            userId: null,
            role: 'reader',
            loading: false,
            error: error instanceof Error ? error.message : 'No se pudo iniciar el espacio.',
          })
      }
    })()
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [revision])
  return (
    <SessionContext value={{ ...state, refresh: () => setRevision((n) => n + 1) }}>
      {children}
    </SessionContext>
  )
}
