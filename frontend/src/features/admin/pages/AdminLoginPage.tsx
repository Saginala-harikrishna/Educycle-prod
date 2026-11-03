
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  InlineNotification,
  PasswordInput,
  TextInput,
} from '@carbon/react'
import '@carbon/styles/css/styles.css'
import { apiFetch } from '../../../lib/api'
import { queryClient } from '../../../lib/queryClient'
import { queryKeys } from '../../../lib/queryKeys'
import { clearSessionCache } from '../../../lib/sessionCache'
import Seo from '../../../components/common/Seo'
import './AdminPages.css'

type AdminProfile = {
  id: string
  full_name: string
  email: string
  role: string
  status: string
}

type LoginResponse = {
  message: string
  user: AdminProfile
}

export default function AdminLoginPage() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await clearSessionCache(queryClient)
      const loginResponse = await apiFetch('/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          email: email.trim(),
          password,
          remember_me: false,
        }),
      })

      const loginData = await loginResponse.json()

      if (!loginResponse.ok) {
        throw new Error(
          typeof loginData.detail === 'string'
            ? loginData.detail
            : 'Unable to sign in. Check your credentials.',
        )
      }

      const result = loginData as LoginResponse

      if (!result.user) {
        throw new Error('The server returned an invalid login response.')
      }

      // Reject ordinary student accounts before opening the dashboard.
      if (result.user.role !== 'admin') {
        await apiFetch('/auth/logout', {
          method: 'POST',
          credentials: 'include',
        })

        throw new Error(
          'This account does not have administrator access.',
        )
      }

      // Verify the authenticated account against the protected admin API.
      const profileResponse = await apiFetch('/admin/me', {
        credentials: 'include',
      })

      if (!profileResponse.ok) {
        await apiFetch('/auth/logout', {
          method: 'POST',
          credentials: 'include',
        })

        throw new Error(
          'Administrator verification failed. Please try again.',
        )
      }

      const profile = (await profileResponse.json()) as AdminProfile

      if (profile.role !== 'admin' || profile.status !== 'active') {
        await apiFetch('/auth/logout', {
          method: 'POST',
          credentials: 'include',
        })

        throw new Error('This administrator account is not active.')
      }

      await clearSessionCache(queryClient)
      queryClient.setQueryData(queryKeys.admin.profile, profile)
      navigate('/admin', { replace: true })
    } catch (err) {
      await clearSessionCache(queryClient)
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to EduCycle. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="admin-login-page">
      <Seo title="Admin Login" noIndex />
      <header className="admin-login-header">
        <Link to="/" className="admin-brand">
          EduCycle<span>.</span>
        </Link>

        <span className="admin-header-label">ADMINISTRATION</span>
      </header>

      <section className="admin-login-content">
        <div className="admin-login-mark" aria-hidden="true">
          <span />
        </div>

        <p className="admin-eyebrow">EDUCYCLE ADMINISTRATION</p>

        <h1>Welcome back.</h1>

        <p className="admin-login-description">
          Sign in to manage your campus marketplace.
        </p>

        {error && (
          <InlineNotification
            kind="error"
            title="Sign-in failed"
            subtitle={error}
            lowContrast
            hideCloseButton
          />
        )}

        <form className="admin-login-form" onSubmit={handleSubmit}>
          <TextInput
            id="admin-email"
            name="email"
            type="email"
            labelText="Administrator email"
            placeholder="admin@example.com"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            required
          />

          <PasswordInput
            id="admin-password"
            name="password"
            labelText="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            required
          />

          <Button
            type="submit"
            className="admin-login-button"
            disabled={loading}
          >
            {loading ? 'Verifying access…' : 'Sign in to dashboard'}
          </Button>
        </form>

        <Link to="/" className="admin-back-link">
          ← Return to EduCycle
        </Link>
      </section>

      <footer className="admin-login-footer">
        Secure administrator access · EduCycle
      </footer>
    </main>
  )
}
