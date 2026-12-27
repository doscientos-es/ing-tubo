import { CheckCircle2, CircleDashed, Database, Files, FilePenLine } from 'lucide-react'

import { useSession } from '@/shared/lib/session'

export function SettingsPage() {
  const { config, email, role } = useSession()
  const items = [
    {
      title: 'Datos',
      icon: <Database size={19} aria-hidden />,
      value: 'Conectado',
      detail: 'Almacenamiento del espacio',
      ready: true,
    },
    {
      title: 'OpenAI',
      icon: <FilePenLine size={19} aria-hidden />,
      value: config?.ai ? 'Activada' : 'No disponible',
      detail: 'Generación de contenido',
      ready: config?.ai,
    },
    {
      title: 'Archivos',
      icon: <Files size={19} aria-hidden />,
      value: 'Privados',
      detail: '20 MB por archivo · 60 MB por informe',
      ready: true,
    },
  ]
  return (
    <main className="page-stack settings-page">
      <header className="page-heading">
        <div>
          <h1>Ajustes</h1>
        </div>
      </header>
      <section className="settings-surface">
        {items.map((item) => (
          <div className="setting-row" key={item.title}>
            <span className="setting-icon">{item.icon}</span>
            <div>
              <h2>{item.title}</h2>
              <p>{item.detail}</p>
            </div>
            <span className={`connection-status ${item.ready ? 'ready' : ''}`}>
              {item.ready ? (
                <CheckCircle2 size={14} aria-hidden />
              ) : (
                <CircleDashed size={14} aria-hidden />
              )}
              {item.value}
            </span>
          </div>
        ))}
      </section>
      <section className="settings-surface account-settings">
        <h2>Tu cuenta</h2>
        <p>{email}</p>
        <p className="help-text">
          {{ owner: 'Propietario', editor: 'Editor', reviewer: 'Revisor', reader: 'Lector' }[role]}
        </p>
      </section>
    </main>
  )
}
