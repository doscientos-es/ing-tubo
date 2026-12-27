import { ToastProvider, UiMessagesProvider } from '@doscientos/ui'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { SessionProvider } from '@/shared/lib/session'

import appCss from '@/app/styles.css?url'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  headers: () => ({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
  }),
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'robots', content: 'noindex, nofollow' },
      {
        name: 'description',
        content:
          'ING-TUBO: informes técnicos con IA, revisión por apartados y publicación online con exportación PDF.',
      },
      { name: 'application-name', content: 'ING-TUBO' },
      { name: 'theme-color', content: '#234b3b' },
      { title: 'ING-TUBO · Ingeniería documental' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: 'data:,' },
    ],
  }),
  shellComponent: Document,
  component: Root,
  errorComponent: ({ reset }) => (
    <main className="public-error">
      <h1>No se pudo abrir esta página</h1>
      <p>Vuelve a intentarlo para continuar con tu informe.</p>
      <button onClick={reset}>Reintentar</button>
    </main>
  ),
  notFoundComponent: () => (
    <main className="public-error">
      <h1>Esta página no está disponible</h1>
      <Link to="/" search={{ q: '', status: 'todos' }}>
        Volver a los informes
      </Link>
    </main>
  ),
})
function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
function Root() {
  const { queryClient } = Route.useRouteContext()
  return (
    <QueryClientProvider client={queryClient}>
      <UiMessagesProvider locale="es">
        <ToastProvider>
          <SessionProvider>
            <Outlet />
          </SessionProvider>
        </ToastProvider>
      </UiMessagesProvider>
    </QueryClientProvider>
  )
}
