import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import '@carbon/styles/css/styles.css'
import './AuthPages.css'

type AuthLayoutProps = {
  titleId: string
  title: string
  description: string
  wide?: boolean
  variant?: 'login' | 'register'
  children: ReactNode
}

export default function AuthLayout({
  titleId,
  title,
  description,
  wide = false,
  variant,
  children,
}: AuthLayoutProps) {
  return (
    <div className={`auth-shell${variant ? ` auth-shell--${variant} auth-shell--modern` : ''}`}>
      <aside className="auth-aside">
        <Link to="/" className="auth-brand auth-brand--light">
          EduCycle<span>.</span>
        </Link>
        <div className="auth-aside-copy">
          <p className="auth-aside-title">Pass on what you’ve finished with.</p>
          <p className="auth-aside-text">
            EduCycle helps students at your campus buy, sell and reuse textbooks
            and study essentials.
          </p>
        </div>
      </aside>

      <div className="auth-column">
        <header className="auth-header">
          <Link to="/" className="auth-brand auth-brand--mobile">
            EduCycle<span>.</span>
          </Link>
          <Link to="/" className="auth-back-link">
            Back to home
          </Link>
        </header>

        <main
          className={`auth-content${wide ? ' auth-content--wide' : ''}${variant ? ` auth-content--${variant}` : ''}`}
          aria-labelledby={titleId}
        >
          <div className="auth-header-copy">
            <h1 id={titleId}>{title}</h1>
            <p className="auth-description">{description}</p>
          </div>
          {children}
        </main>

        <footer className="auth-footer">
          © {new Date().getFullYear()} EduCycle · Academic essentials, reused.
        </footer>
      </div>
    </div>
  )
}