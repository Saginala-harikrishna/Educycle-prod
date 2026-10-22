
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Button,
  Checkbox,
  PasswordInput,
  TextInput,
} from '@carbon/react'
import { apiFetch } from '../../../lib/api'
import { queryClient } from '../../../lib/queryClient'
import Seo from '../../../components/common/Seo'
import AuthLayout from './AuthLayout'
import { getErrorMessage, readResponse } from './authUtils'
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

type LocationState = {
  registered?: boolean
  email?: string
} | null

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const fromRegister = (location.state as LocationState) ?? null

  const [email, setEmail] = useState(fromRegister?.email ?? '')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showForgotHelp, setShowForgotHelp] = useState(false)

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
          email: email.trim().toLowerCase(),
          password,
          remember_me: rememberMe,
        }),
      })

      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(getErrorMessage(
          data,
          'Unable to sign in. Please check your details and try again.',
        ))
      }

      const result = data as LoginResponse | null

      if (!result?.user) {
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
    <>
      <Seo
        title="Sign In | EduCycle Campus Marketplace"
        description="Sign in to your EduCycle account to buy, sell, or manage student textbooks and college essentials."
        canonical="/login"
      />
      <AuthLayout
        titleId="login-title"
        title="Sign in"
        description="Sign in to manage your academic essentials."
      >
        {fromRegister?.registered && !error && (
          <div className="auth-alert" role="status">
            <span className="auth-alert-title">Account created</span>
            Sign in with your new password to continue.
          </div>
        )}

        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            <span className="auth-alert-title">Sign-in failed</span>
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <TextInput
            id="login-email"
            name="email"
            type="email"
            labelText="Email address"
            placeholder="you@example.com"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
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

            <button
              type="button"
              className="auth-forgot-button"
              aria-expanded={showForgotHelp}
              onClick={() => setShowForgotHelp((prev) => !prev)}
            >
              <span>Forgot password?</span>
              <span className="auth-coming-soon">Coming soon</span>
            </button>
          </div>

          {showForgotHelp && (
            
            <p className="auth-forgot-hint" role="status">
              Password recovery is not available yet. Please{" "}
              <a href="mailto:admin@educycle.tech">
                contact EduCycle support
              </a>{" "}
              if you cannot access your account.
            </p>

          )}

          <Button
            type="submit"
            className="auth-primary-btn auth-submit-button"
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
      </AuthLayout>
    </>
  )
}
