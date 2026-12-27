import { AuthPasswordRequirements, Button } from '@doscientos/ui'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { authMessage } from '@/shared/lib/auth-message'
import { getAuth } from '@/shared/lib/client'

import { PasswordField } from './auth-fields'
import { AuthLayout } from './auth-layout'
import { ErrorNotice } from './common'

export function RecoveryPage() {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<unknown>(null)
  async function save() {
    setError(null)
    if (password.length < 12 || password !== repeat) {
      setError(new Error('Usa al menos 12 caracteres y repite la misma contraseña.'))
      return
    }
    setBusy(true)
    try {
      await (await getAuth()).auth.updatePassword(password)
      setDone(true)
    } catch (failure) {
      setError(
        authMessage(
          failure,
          'El enlace no es válido o ha caducado. Solicita uno nuevo desde la pantalla de acceso.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout
      title={done ? 'Contraseña actualizada' : 'Crea tu nueva contraseña'}
      description={
        done
          ? 'Ya puedes entrar en tu espacio de trabajo.'
          : 'Elige una que no uses en otros servicios.'
      }
    >
      {done ? (
        <div className="auth-form">
          <Link className="primary-link" to="/" search={{ q: '', status: 'todos' }}>
            Ir a mis informes
          </Link>
        </div>
      ) : (
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <PasswordField
            label="Nueva contraseña"
            autoComplete="new-password"
            minLength={12}
            value={password}
            onChange={setPassword}
          />
          <PasswordField
            label="Repetir contraseña"
            autoComplete="new-password"
            value={repeat}
            onChange={setRepeat}
          />
          <AuthPasswordRequirements
            items={[
              { id: 'length', label: 'Al menos 12 caracteres', met: password.length >= 12 },
              {
                id: 'match',
                label: 'Las contraseñas coinciden',
                met: password.length > 0 && password === repeat,
              },
            ]}
          />
          {error ? <ErrorNotice error={error} /> : null}
          <Button type="submit" isPending={busy} pendingLabel="Guardando…">
            Guardar contraseña
          </Button>
          <Link className="auth-link" to="/" search={{ q: '', status: 'todos' }}>
            Volver a iniciar sesión
          </Link>
        </form>
      )}
    </AuthLayout>
  )
}
