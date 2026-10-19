
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  Checkbox,
  InlineNotification,
  PasswordInput,
  TextInput,
} from '@carbon/react'
import { apiFetch } from '../../../lib/api'
import { queryClient } from '../../../lib/queryClient'
import Seo from '../../../components/common/Seo'
import './AuthPages.css'

type LoginResponse = {
  message: string
  user: {
    id: string
    full_name: string
    email: string
    role: string
  }
}

export default function LoginPage() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await apiFetch('/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          email,
          password,
          remember_me: rememberMe,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string'
            ? data.detail
            : 'Unable to sign in. Please check your details and try again.',
        )
      }

      const result = data as LoginResponse

      if (!result.user) {
        throw new Error('Login response did not contain user information.')
      }

      queryClient.setQueryData(['currentUser'], result.user)
      navigate('/marketplace', { replace: true })
    } catch (err) {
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
    <main className="auth-page">
      <Seo
        title="Sign In | EduCycle Campus Marketplace"
        description="Sign in to your EduCycle account to buy, sell, or manage student textbooks and college essentials."
        canonical="/login"
      />
      <header className="auth-header">
        <Link to="/" className="auth-brand">
          EduCycle<span>.</span>
        </Link>

        <Link to="/" className="auth-back-link">
          Back to home
        </Link>
      </header>

      <section className="auth-content" aria-labelledby="login-title">
        <p className="auth-eyebrow">EDUCYCLE ACCOUNT</p>

        <h1 id="login-title">Sign in</h1>

        <p className="auth-description">
          Sign in to manage your academic essentials.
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

        <form className="auth-form" onSubmit={handleSubmit}>
          <TextInput
            id="login-email"
            name="email"
            type="email"
            labelText="Email address"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            required
          />

          <PasswordInput
            id="login-password"
            name="password"
            labelText="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            required
          />

          <div className="auth-options">
            <Checkbox
              id="remember-me"
              labelText="Remember me"
              checked={rememberMe}
              onChange={(_, data) => setRememberMe(data.checked)}
            />

            <Link to="/forgot-password" className="auth-text-link">
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            className="auth-submit-button"
            disabled={loading}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p className="auth-switch">
          Don't have an account?{' '}
          <Link to="/register" className="auth-text-link">
            Create account
          </Link>
        </p>
      </section>

      <footer className="auth-footer">
        © EduCycle · Academic essentials, reused.
      </footer>
    </main>
  )
}
