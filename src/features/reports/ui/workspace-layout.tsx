import {
  Avatar,
  AvatarFallback,
  Button,
  DropdownMenu,
  DropdownMenuItem,
  WorkspaceShell,
} from '@doscientos/ui'
import { useQueryClient } from '@tanstack/react-query'
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import {
  ChevronsUpDown,
  Files,
  FileText,
  LayoutTemplate,
  LogOut,
  Megaphone,
  Settings2,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { productUpdates, useProductUpdatesRead } from '@/features/product-updates'
import { getAuth } from '@/shared/lib/client'
import { useSession } from '@/shared/lib/session'

import { Brand, ErrorNotice, LoadingPage } from './common'
import { LoginPage } from './login-page'
import { WorkspaceSearch } from './workspace-search'

export function WorkspaceLayout() {
  const { config, loading, email, userId, error, refresh } = useSession()
  const location = useRouterState({ select: (state) => state.location })
  const { unread } = useProductUpdatesRead(productUpdates, 'ing-tubo', userId)
  const isUpdates =
    location.pathname === '/ajustes' && (location.search as { tab?: string }).tab === 'novedades'
  const cache = useQueryClient()
  const [searchOpen, setSearchOpen] = useState(false)
  const [logoutError, setLogoutError] = useState<unknown>(null)
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,[contenteditable=true]')
      )
        return
      event.preventDefault()
      setSearchOpen((open) => !open)
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  if (loading) return <LoadingPage />
  if (!email) return <LoginPage />
  const navigation = [
    {
      id: 'reports',
      label: 'Informes',
      href: '/',
      icon: <FileText aria-hidden />,
      active: location.pathname === '/' || location.pathname.startsWith('/informes'),
    },
    {
      id: 'files',
      label: 'Archivos',
      href: '/archivos',
      icon: <Files aria-hidden />,
      active: location.pathname === '/archivos',
    },
    {
      id: 'template',
      label: 'Plantilla',
      href: '/plantilla',
      icon: <LayoutTemplate aria-hidden />,
      active: location.pathname === '/plantilla',
    },
    {
      id: 'settings',
      label: 'Ajustes',
      href: '/ajustes',
      icon: <Settings2 aria-hidden />,
      active: location.pathname === '/ajustes' && !isUpdates,
    },
    {
      id: 'updates',
      label: unread ? `Novedades (${unread})` : 'Novedades',
      mobileLabel: 'Novedades',
      href: '/ajustes?tab=novedades',
      icon: <Megaphone aria-hidden />,
      active: isUpdates,
    },
  ]
  async function logout() {
    try {
      setLogoutError(null)
      await (await getAuth()).auth.signOut()
      await cache.cancelQueries()
      cache.clear()
      refresh()
    } catch {
      setLogoutError(new Error('No se pudo cerrar la sesión. Inténtalo de nuevo.'))
    }
  }
  return (
    <>
      <a className="skip-link" href="#workspace-content">
        Ir al contenido
      </a>
      <WorkspaceShell
        className="ing-workspace-shell"
        brand={
          <Link to="/" search={{ q: '', status: 'todos' }} aria-label="ING-TUBO · Inicio">
            <Brand />
          </Link>
        }
        groups={[{ id: 'workspace', items: navigation }]}
        onSearch={() => setSearchOpen(true)}
        searchLabel="Buscar"
        searchShortcut="Ctrl K"
        mobileItemIds={['reports', 'files', 'template', 'updates']}
        mobileHeaderActions={
          <AccountMenu compact email={email} test={Boolean(config?.test)} logout={logout} />
        }
        sidebarFooter={<AccountMenu email={email} test={Boolean(config?.test)} logout={logout} />}
      >
        {error || logoutError ? <ErrorNotice error={error || logoutError} /> : null}
        <div id="workspace-content" tabIndex={-1}>
          <Outlet />
        </div>
      </WorkspaceShell>
      <WorkspaceSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  )
}

function AccountMenu({
  compact = false,
  email,
  test,
  logout,
}: {
  compact?: boolean
  email: string
  test: boolean
  logout: () => Promise<void>
}) {
  const navigate = useNavigate()
  return (
    <DropdownMenu
      trigger={
        <Button
          variant="ghost"
          className={compact ? 'mobile-account' : 'workspace-account'}
          aria-label="Opciones de tu cuenta"
        >
          <Avatar size="sm">
            <AvatarFallback>IT</AvatarFallback>
          </Avatar>
          {!compact && (
            <>
              <span>
                <strong>Ing-Tubo</strong>
                <small>{test ? 'Espacio de trabajo' : email}</small>
              </span>
              <ChevronsUpDown size={14} aria-hidden />
            </>
          )}
        </Button>
      }
    >
      <DropdownMenuItem
        id="settings"
        textValue="Ajustes del espacio"
        onAction={() => void navigate({ to: '/ajustes' })}
      >
        <Settings2 size={15} aria-hidden />
        Ajustes del espacio
      </DropdownMenuItem>
      {!test && (
        <DropdownMenuItem id="logout" textValue="Cerrar sesión" onAction={() => void logout()}>
          <LogOut size={15} aria-hidden />
          Cerrar sesión
        </DropdownMenuItem>
      )}
    </DropdownMenu>
  )
}
