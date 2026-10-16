
import { useEffect, useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { apiFetch } from '../../lib/api'
import './Navbar.css'

type AuthUser = {
  id: string
  full_name: string
  email: string
  role: string
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)

  function closeMenu() {
    setMenuOpen(false)
  }

  useEffect(() => {
    let cancelled = false

    async function fetchCurrentUser() {
      try {
        const response = await apiFetch('/auth/me', {
          method: 'GET',
          credentials: 'include',
        })

        if (!response.ok) {
          if (!cancelled) setUser(null)
          return
        }

        const currentUser: AuthUser = await response.json()

        if (!cancelled) {
          setUser(currentUser)
        }
      } catch {
        if (!cancelled) {
          setUser(null)
        }
      }
    }

    void fetchCurrentUser()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <header className="site-header">
      <nav className="navbar" aria-label="Main navigation">
        <Link
          to="/"
          className="navbar-brand"
          onClick={closeMenu}
          aria-label="EduCycle home"
        >
          EduCycle<span className="brand-period">.</span>
        </Link>

        <button
          className="navbar-menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span />
          <span />
        </button>

        <div className={`navbar-links ${menuOpen ? 'is-open' : ''}`}>
          <NavLink
            to="/"
            end
            className={({ isActive }: { isActive: boolean }) =>
              `navbar-link ${isActive ? 'is-active' : ''}`
            }
            onClick={closeMenu}
          >
            Home
          </NavLink>

          <NavLink
            to="/marketplace"
            className={({ isActive }: { isActive: boolean }) =>
              `navbar-link ${isActive ? 'is-active' : ''}`
            }
            onClick={closeMenu}
          >
            Marketplace
          </NavLink>

          <Link
            to="/marketplace"
            className="navbar-link navbar-sell-link"
            onClick={closeMenu}
          >
            Explore items
          </Link>

          {user ? (
            <div
              className="navbar-user"
              title={user.email}
              aria-label={`Signed in as ${user.full_name}`}
            >
              <span className="navbar-user-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <circle
                    cx="12"
                    cy="8"
                    r="4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M4.5 20C4.5 16.4 7.5 14 12 14C16.5 14 19.5 16.4 19.5 20"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>

              <span className="navbar-user-details">
                <span className="navbar-user-name">
                  {user.full_name}
                </span>
                <span className="navbar-user-label">
                  My account
                </span>
              </span>
            </div>
          ) : (
            <Link
              to="/login"
              className="navbar-account-link"
              onClick={closeMenu}
            >
              Sign in
            </Link>
          )}
        </div>
      </nav>
    </header>
  )
}
