import { useState, useEffect } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useCurrentUser } from '../../features/marketplace/hooks/useCurrentUserName'
import useCart from '../../features/cart/hooks/useCart'
import Skeleton from '../common/Skeleton'
import './Navbar.css'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, isLoading } = useCurrentUser()
  const { count: cartCount } = useCart()

  function closeMenu() {
    setMenuOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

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

        {menuOpen && (
          <div
            className="navbar-backdrop"
            onClick={closeMenu}
            aria-hidden="true"
          />
        )}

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

          {user && (
            <>
              <NavLink
                to="/my-listings"
                className={({ isActive }: { isActive: boolean }) =>
                  `navbar-link ${isActive ? 'is-active' : ''}`
                }
                onClick={closeMenu}
              >
                My Listings
              </NavLink>

              <NavLink
                to="/cart"
                className={({ isActive }: { isActive: boolean }) =>
                  `navbar-link navbar-cart-link ${isActive ? 'is-active' : ''}`
                }
                onClick={closeMenu}
              >
                <span>Cart</span>
                {cartCount > 0 && <span className="navbar-badge">{cartCount}</span>}
              </NavLink>

              <NavLink
                to="/support/tickets"
                className={({ isActive }: { isActive: boolean }) =>
                  `navbar-link ${isActive ? 'is-active' : ''}`
                }
                onClick={closeMenu}
              >
                Support
              </NavLink>
            </>
          )}

          {isLoading ? (
            <div
              className="navbar-user navbar-user-loading"
              aria-hidden="true"
            >
              <Skeleton variant="circular" width={28} height={28} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Skeleton variant="text" width={75} height={12} />
                <Skeleton variant="text" width={50} height={10} />
              </div>
            </div>
          ) : user ? (
            <Link
              to="/profile"
              className="navbar-user"
              title={`Signed in as ${user.email} - View Profile`}
              aria-label={`Signed in as ${user.full_name}. View profile`}
              onClick={closeMenu}
            >
              <span className="navbar-user-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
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
                  Profile &amp; Settings
                </span>
              </span>
            </Link>
          ) : (
            <div className="navbar-auth-group">
              <Link
                to="/login"
                className="navbar-account-link"
                onClick={closeMenu}
              >
                Sign in
              </Link>
            </div>
          )}
        </div>
      </nav>
    </header>
  )
}
