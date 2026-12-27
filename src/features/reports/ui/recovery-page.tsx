import { AuthCard, AuthPasswordRequirements, AuthShell, Button, TextField } from '@doscientos/ui'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { getAuth } from '@/shared/lib/client'

import { Brand, ErrorNotice, Saved } from './common'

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
    } catch {
      setError(
        new Error(
          'El enlace no es válido o ha caducado. Solicita uno nuevo desde la pantalla de acceso.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthShell
      logo={<Brand />}
      title="Actualiza tu contraseña"
      footer={
        <Link to="/" search={{ q: '', status: 'todos' }}>
          Volver a informes
        </Link>
      }
    >
      <AuthCard>
        {done ? (
          <Saved>Contraseña actualizada.</Saved>
        ) : (
          <form
            className="recovery-form"
            onSubmit={(event) => {
              event.preventDefault()
              void save()
            }}
          >
            <TextField
              label="Nueva contraseña"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={setPassword}
              minLength={12}
              required
            />
            <TextField
              label="Repetir contraseña"
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={setRepeat}
              required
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
            <Button type="submit" isPending={busy}>
              Guardar contraseña
            </Button>
          </form>
        )}
      </AuthCard>
    </AuthShell>
  )
}
