import { AuthCard, Button, PasswordInput, TextField } from '@doscientos/ui'
import { useState } from 'react'

import { getAuth } from '@/shared/lib/client'
import { useSession } from '@/shared/lib/session'

import { Brand, ErrorNotice, Saved } from './common'

export function LoginPage() {
  const { refresh, error: setupError } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  async function submit(reset = false) {
    setBusy(true)
    setError(null)
    try {
      const { auth } = await getAuth()
      if (reset) {
        await auth.requestPasswordReset(email, `${window.location.origin}/recuperar`)
        setSent(true)
      } else {
        await auth.signIn({ email, password })
        refresh()
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure : new Error('No se pudo iniciar sesión.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login-page">
      <div className="login-story">
        <Brand />
        <div>
          <span className="login-line" />
          <h1>
            Tu espacio
            <br />
            <em>de informes.</em>
          </h1>
        </div>
        <small>Acceso privado</small>
      </div>
      <AuthCard className="login-form">
        <h2>Acceder</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <TextField
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            required
          />
          <label className="password-field" htmlFor="login-password">
            <span>Contraseña</span>
            <PasswordInput
              id="login-password"
              aria-label="Contraseña"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              minLength={8}
              required
            />
          </label>
          <Button type="submit" isPending={busy} pendingLabel="Conectando…">
            Entrar
          </Button>
        </form>
        <Button variant="ghost" onPress={() => void submit(true)} isDisabled={busy || !email}>
          He olvidado mi contraseña
        </Button>
        {sent && <Saved>Revisa tu correo para recuperar el acceso.</Saved>}
        {(error || setupError) && <ErrorNotice error={error || setupError} />}
      </AuthCard>
    </main>
  )
}
