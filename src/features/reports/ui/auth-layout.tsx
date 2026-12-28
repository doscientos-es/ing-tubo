import { useEffect, useRef, type ReactNode } from 'react'

import scaffoldPhoto from '@/shared/assets/auth-scaffold.webp'

import { Brand } from './common'

export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const shownTitle = useRef(title)
  useEffect(() => {
    if (shownTitle.current === title) return
    shownTitle.current = title
    heading.current?.focus()
  }, [title])
  return (
    <main className="auth-page">
      <section className="auth-panel">
        <Brand />
        <div className="auth-content">
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p className="auth-description">{description}</p>
          {children}
        </div>
        <p className="auth-note">Acceso solo para usuarios autorizados.</p>
      </section>
      <aside className="auth-visual">
        <img src={scaffoldPhoto} alt="" />
        <div>
          <strong>Cada obra, bien documentada.</strong>
          <p>Planos, fotografías e informes técnicos de andamios en un solo lugar.</p>
        </div>
      </aside>
    </main>
  )
}
