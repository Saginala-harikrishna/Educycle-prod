
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined'
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined'
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined'
import RefreshOutlinedIcon from '@mui/icons-material/Refresh'
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined'
import TelegramIcon from '@mui/icons-material/Telegram';
import LogoutIcon from '@mui/icons-material/Logout'
import { apiFetch } from '../../../lib/api'
import { currentUserQueryKey } from '../../../lib/currentUser'
import { useCurrentUser } from '../../marketplace/hooks/useCurrentUserName'
import Seo from '../../../components/common/Seo'
import UserProfileSkeleton from '../components/UserProfileSkeleton'
import { listingKeys } from '../../marketplace/api/listingKeys'
import { clearSessionCache, getSessionGeneration, isCurrentSession } from '../../../lib/sessionCache'
import './UserPage.css'

type UserProfile = {
  id?: string
  full_name: string
  email: string
  role?: string
  telegram_username?: string | null
  college_name?: string | null
}

type UserPageProps = {
  embedded?: boolean
}

export default function UserPage({ embedded = false }: UserPageProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const {
    user: currentUser,
    isLoading,
    isError,
    error: profileQueryError,
    refetch: refetchCurrentUser,
  } = useCurrentUser()
  const user = currentUser as UserProfile | null
  const [telegramDraft, setTelegramDraft] = useState('')
  const [editingTelegram, setEditingTelegram] = useState(false)
  const [savingTelegram, setSavingTelegram] = useState(false)
  const [telegramError, setTelegramError] = useState('')
  const [telegramSaved, setTelegramSaved] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  async function reloadProfile() {
    const result = await refetchCurrentUser()
    if (result.data) {
      setTelegramDraft((result.data.telegram_username ?? '').replace(/^@/, ''))
    } else if (!result.error) {
        navigate('/login', { replace: true })
    }
  }

  async function saveTelegramUsername(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const username = telegramDraft.trim().replace(/^@/, '')

    if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(username)) {
      setTelegramError('Enter a valid Telegram username (5–32 characters).')
      return
    }

    setSavingTelegram(true)
    setTelegramError('')
    setTelegramSaved(false)
    const sessionGeneration = getSessionGeneration()

    try {
      const response = await apiFetch('/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telegram_username: username }),
      })

      if (response.status === 401) {
        navigate('/login', { replace: true })
        return
      }

      if (!response.ok) {
        throw new Error('Could not update your Telegram username. Please try again.')
      }

      const profile = (await response.json()) as UserProfile
      if (!isCurrentSession(sessionGeneration)) return
      queryClient.setQueryData(currentUserQueryKey, profile)
      setTelegramDraft((profile.telegram_username ?? '').replace(/^@/, ''))
      setEditingTelegram(false)
      setTelegramSaved(true)
      void queryClient.invalidateQueries({ queryKey: listingKeys.all })
    } catch (err) {
      setTelegramError(
        err instanceof Error
          ? err.message
          : 'Unable to update your Telegram username.',
      )
    } finally {
      setSavingTelegram(false)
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

      await clearSessionCache(queryClient)
      queryClient.setQueryData(currentUserQueryKey, null)
      navigate('/login', { replace: true })
    } catch (err) {
      setLogoutError(
        err instanceof Error ? err.message : 'Unable to log out.',
      )
    } finally {
      setLoggingOut(false)
    }
  }

  if (isLoading) {
    return (
      <>
        <Seo title="Loading Profile..." noIndex />
        <UserProfileSkeleton embedded={embedded} />
      </>
    )
  }

  if (isError || !user) {
    return (
      <main className={`user-page${embedded ? ' is-marketplace-embedded' : ''}`}>
        <Seo title="Profile Unavailable" noIndex />
        <div className="user-state-card">
          <div className="user-state-icon">
            <PersonOutlineOutlinedIcon />
          </div>
          <h1>Profile unavailable</h1>
          <p>
            {profileQueryError instanceof Error
              ? profileQueryError.message
              : 'Your profile information could not be found.'}
          </p>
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
    <main className={`user-page${embedded ? ' is-marketplace-embedded' : ''}`}>
      <Seo title="My Profile" noIndex />
      {!embedded && (
        <header className="user-page-header">
          <Link to="/marketplace" className="user-back-link">
            <ArrowBackOutlinedIcon />
            Back to marketplace
          </Link>
          <span className="user-page-brand">
            EduCycle<span>.</span>
          </span>
        </header>
      )}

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
                <TelegramIcon />
              </span>
              <div>
                <p>Telegram username</p>
                {editingTelegram ? (
                  <form
                    className="user-telegram-edit-form"
                    onSubmit={(event) => void saveTelegramUsername(event)}
                  >
                    <label className="user-visually-hidden" htmlFor="telegram-username">
                      Telegram username
                    </label>
                    <span className="user-telegram-input-wrap">
                      <span aria-hidden="true">@</span>
                      <input
                        id="telegram-username"
                        name="telegram_username"
                        autoComplete="off"
                        value={telegramDraft}
                        onChange={(event) => {
                          setTelegramDraft(event.currentTarget.value)
                          setTelegramError('')
                          setTelegramSaved(false)
                        }}
                        disabled={savingTelegram}
                        maxLength={32}
                      />
                    </span>
                    <button
                      type="submit"
                      className="user-telegram-action user-telegram-save"
                      disabled={savingTelegram}
                    >
                      <SaveOutlinedIcon />
                      {savingTelegram ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      className="user-telegram-action"
                      onClick={() => {
                        setTelegramDraft((user.telegram_username ?? '').replace(/^@/, ''))
                        setTelegramError('')
                        setEditingTelegram(false)
                      }}
                      disabled={savingTelegram}
                      aria-label="Cancel editing Telegram username"
                    >
                      <CloseOutlinedIcon />
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="user-telegram-display">
                    <h3>
                      {user.telegram_username
                        ? `@${user.telegram_username.replace(/^@/, '')}`
                        : 'Not provided'}
                    </h3>
                    <button
                      type="button"
                      className="user-telegram-action"
                      onClick={() => {
                        setTelegramDraft((user.telegram_username ?? '').replace(/^@/, ''))
                        setTelegramError('')
                        setEditingTelegram(true)
                      }}
                      aria-label="Edit Telegram username"
                    >
                      <EditOutlinedIcon />
                      Edit
                    </button>
                  </div>
                )}
                {telegramError && (
                  <p className="user-telegram-feedback is-error" role="alert">
                    {telegramError}
                  </p>
                )}
                {telegramSaved && (
                  <p className="user-telegram-feedback" role="status">
                    Telegram username updated.
                  </p>
                )}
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
