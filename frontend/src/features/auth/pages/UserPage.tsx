
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined'
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined'
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined'
import RefreshOutlinedIcon from '@mui/icons-material/Refresh'
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import { apiFetch } from '../../../lib/api'
import Seo from '../../../components/common/Seo'
import UserProfileSkeleton from '../components/UserProfileSkeleton'
import './UserPage.css'

type UserProfile = {
  id?: string
  full_name: string
  email: string
  role?: string
  college_name?: string | null
}

export default function UserPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      setLoading(true)
      setError('')

      try {
        const response = await apiFetch('/auth/me', {
          method: 'GET',
          credentials: 'include',
          signal: controller.signal,
        })

        if (response.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        if (!response.ok) {
          throw new Error('We could not load your profile. Please try again.')
        }

        const profile = (await response.json()) as UserProfile
        setUser(profile)
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to EduCycle.',
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadProfile()

    return () => controller.abort()
  }, [navigate])

  async function reloadProfile() {
    setLoading(true)
    setError('')

    try {
      const response = await apiFetch('/auth/me', {
        credentials: 'include',
      })

      if (response.status === 401) {
        navigate('/login', { replace: true })
        return
      }

      if (!response.ok) {
        throw new Error('We could not load your profile. Please try again.')
      }

      setUser((await response.json()) as UserProfile)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to EduCycle.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError('')

    try {
      const response = await apiFetch('/auth/logout', {
        method: 'POST',
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('Logout failed. Please try again.')
      }

      queryClient.setQueryData(['currentUser'], null)
      queryClient.clear()
      setUser(null)
      navigate('/login', { replace: true })
    } catch (err) {
      setLogoutError(
        err instanceof Error ? err.message : 'Unable to log out.',
      )
    } finally {
      setLoggingOut(false)
    }
  }

  if (loading) {
    return (
      <>
        <Seo title="Loading Profile..." noIndex />
        <UserProfileSkeleton />
      </>
    )
  }

  if (error || !user) {
    return (
      <main className="user-page">
        <Seo title="Profile Unavailable" noIndex />
        <div className="user-state-card">
          <div className="user-state-icon">
            <PersonOutlineOutlinedIcon />
          </div>
          <h1>Profile unavailable</h1>
          <p>{error || 'Your profile information could not be found.'}</p>
          <button
            type="button"
            className="user-primary-button"
            onClick={() => void reloadProfile()}
          >
            <RefreshOutlinedIcon />
            Try again
          </button>
          <Link to="/marketplace" className="user-back-link">
            <ArrowBackOutlinedIcon />
            Back to marketplace
          </Link>
        </div>
      </main>
    )
  }

  const initials = user.full_name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')

  return (
    <main className="user-page">
      <Seo title="My Profile" noIndex />
      <header className="user-page-header">
        <Link to="/marketplace" className="user-back-link">
          <ArrowBackOutlinedIcon />
          Back to marketplace
        </Link>
        <span className="user-page-brand">
          EduCycle<span>.</span>
        </span>
      </header>

      <div className="user-profile-container">
        <div className="user-page-heading">
          <div>
            <p className="user-eyebrow">YOUR ACCOUNT</p>
            <h1>My Profile</h1>
            <p className="user-page-description">
              Manage your account and view your personal information.
            </p>
          </div>
        </div>

        <section className="user-profile-hero">
          <div className="user-avatar" aria-label="Profile initials">
            {initials || <PersonOutlineOutlinedIcon />}
          </div>

          <div className="user-hero-details">
            <h2>{user.full_name}</h2>
            <p>{user.email}</p>
            <div className="user-account-badges">
              <span className="user-account-badge">
                <ShieldOutlinedIcon />
                {user.role || 'Member'}
              </span>
              <span className="user-account-status">
                <span />
                Account information
              </span>
            </div>
            <button
              type="button"
              className="user-logout-button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
            >
              <LogoutIcon />
              {loggingOut ? 'Logging out...' : 'Log out'}
            </button>

            {logoutError && (
              <p className="user-logout-error" role="alert">
                {logoutError}
              </p>
            )}
          </div>
        </section>

        <section className="user-info-section">
          <div className="user-section-heading">
            <div>
              <h2>Personal information</h2>
              <p>Information associated with your EduCycle account.</p>
            </div>
          </div>

          <div className="user-info-grid">
            <article className="user-info-card">
              <span className="user-info-icon">
                <PersonOutlineOutlinedIcon />
              </span>
              <div>
                <p>Full name</p>
                <h3>{user.full_name || 'Not provided'}</h3>
              </div>
            </article>

            <article className="user-info-card">
              <span className="user-info-icon">
                <EmailOutlinedIcon />
              </span>
              <div>
                <p>Email address</p>
                <h3>{user.email || 'Not provided'}</h3>
              </div>
            </article>

            <article className="user-info-card">
              <span className="user-info-icon">
                <SchoolOutlinedIcon />
              </span>
              <div>
                <p>College / Institution</p>
                <h3>{user.college_name || 'Not provided'}</h3>
              </div>
            </article>

            <article className="user-info-card">
              <span className="user-info-icon">
                <ShieldOutlinedIcon />
              </span>
              <div>
                <p>Account role</p>
                <h3>{user.role || 'Member'}</h3>
              </div>
            </article>
          </div>
        </section>

        <section className="user-account-note">
          <ShieldOutlinedIcon />
          <div>
            <h2>Your account, your community</h2>
            <p>
              Keep your account information accurate when using EduCycle
              to discover and exchange academic essentials.
            </p>
          </div>
        </section>

        <footer className="user-profile-footer">
          <span>EduCycle · Student marketplace</span>
          <Link to="/marketplace">Explore marketplace</Link>
        </footer>
      </div>
    </main>
  )
}
