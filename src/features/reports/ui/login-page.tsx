import { Button } from '@doscientos/ui'
import { useState } from 'react'

import { authMessage } from '@/shared/lib/auth-message'
import { getAuth } from '@/shared/lib/client'
import { useSession } from '@/shared/lib/session'

import { EmailField, PasswordField } from './auth-fields'
import { AuthLayout } from './auth-layout'
import { ErrorNotice } from './common'

type View = 'sign-in' | 'reset' | 'sent'

export function LoginPage() {
  const { refresh, error: setupError } = useSession()
  const [view, setView] = useState<View>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  function show(next: View) {
    setError(null)
    setView(next)
  }
  async function run(work: () => Promise<void>, fallback: string) {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (failure) {
      setError(authMessage(failure, fallback))
    } finally {
      setBusy(false)
    }
  }
  const signIn = () =>
    run(async () => {
      await (await getAuth()).auth.signIn({ email, password })
      refresh()
    }, 'No se pudo iniciar sesión. Vuelve a intentarlo.')
  const requestReset = () =>
    run(async () => {
      const { auth } = await getAuth()
      await auth.requestPasswordReset(email, `${window.location.origin}/recuperar`)
      show('sent')
    }, 'No se pudo enviar el enlace. Vuelve a intentarlo.')
  const heading = {
    'sign-in': {
      title: 'Bienvenido de nuevo',
      description: 'Entra para preparar y compartir tus informes.',
    },
    reset: {
      title: 'Recupera tu acceso',
      description: 'Te enviaremos un enlace para crear una contraseña nueva.',
    },
    sent: {
      title: 'Revisa tu correo',
      description: `Si hay una cuenta con ${email}, recibirás un enlace en unos minutos. Mira también en spam.`,
    },
  }[view]
  const back = (
    <Button variant="ghost" onPress={() => show('sign-in')} isDisabled={busy}>
      Volver a iniciar sesión
    </Button>
  )
  return (
    <AuthLayout {...heading}>
      {view === 'sign-in' && (
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void signIn()
          }}
        >
          <EmailField value={email} onChange={setEmail} />
          <PasswordField
            label="Contraseña"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
          {(error || setupError) && <ErrorNotice error={error || setupError} />}
          <Button type="submit" isPending={busy} pendingLabel="Conectando…">
            Entrar
          </Button>
          <Button variant="ghost" onPress={() => show('reset')} isDisabled={busy}>
            He olvidado mi contraseña
          </Button>
        </form>
      )}
      {view === 'reset' && (
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void requestReset()
          }}
        >
          <EmailField value={email} onChange={setEmail} />
          {error ? <ErrorNotice error={error} /> : null}
          <Button type="submit" isPending={busy} pendingLabel="Enviando…">
            Enviar enlace
          </Button>
          {back}
        </form>
      )}
      {view === 'sent' && <div className="auth-form">{back}</div>}
    </AuthLayout>
  )
}
