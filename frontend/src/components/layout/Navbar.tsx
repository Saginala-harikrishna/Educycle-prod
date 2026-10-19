import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useCurrentUser } from '../../features/marketplace/hooks/useCurrentUserName'
import Skeleton from '../common/Skeleton'
import './Navbar.css'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, isLoading } = useCurrentUser()

  function closeMenu() {
    setMenuOpen(false)
  }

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

          {isLoading ? (
            <div
              className="navbar-user"
              style={{ opacity: 0.85, pointerEvents: 'none', display: 'flex', alignItems: 'center', gap: 10 }}
              aria-hidden="true"
            >
              <Skeleton variant="circular" width={28} height={28} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Skeleton variant="text" width={75} height={12} />
                <Skeleton variant="text" width={50} height={10} />
              </div>
            </div>
          ) : user ? (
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
