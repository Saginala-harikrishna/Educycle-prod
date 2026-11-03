
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Button,
  Checkbox,
  PasswordInput,
  TextInput,
} from '@carbon/react'
import { apiFetch } from '../../../lib/api'
import { currentUserQueryKey } from '../../../lib/currentUser'
import { queryClient } from '../../../lib/queryClient'
import {
  clearSessionCache,
  resetSessionQueryCache,
} from '../../../lib/sessionCache'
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
  passwordReset?: boolean
  from?: string
} | null

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const fromRegister = (location.state as LocationState) ?? null
  const returnTo = fromRegister?.from?.startsWith('/') &&
    !fromRegister.from.startsWith('//')
    ? fromRegister.from
    : '/marketplace'

  const [email, setEmail] = useState(fromRegister?.email ?? '')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const loginInFlight = useRef(false)
  const [error, setError] = useState('')
  const [forgotMode, setForgotMode] = useState(false)
  const [resetCodeSent, setResetCodeSent] = useState(false)
  const [resetComplete, setResetComplete] = useState(false)
  const [resetOTP, setResetOTP] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resetMessage, setResetMessage] = useState('')
  const [resetCooldown, setResetCooldown] = useState(0)

  useEffect(() => {
    if (resetCooldown <= 0) return

    const intervalId = window.setInterval(() => {
      setResetCooldown((current) => Math.max(0, current - 1))
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [resetCooldown])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loginInFlight.current) return
    loginInFlight.current = true
    setError('')
    setLoading(true)

    try {
      await resetSessionQueryCache(queryClient)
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

      await clearSessionCache(queryClient)
      queryClient.setQueryData(currentUserQueryKey, result.user)
      navigate(returnTo, { replace: true })
    } catch (err) {
      await clearSessionCache(queryClient)
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to EduCycle. Please try again.',
      )
    } finally {
      loginInFlight.current = false
      setLoading(false)
    }
  }

  function startPasswordReset() {
    setError('')
    navigate('/login', { replace: true, state: null })
    setForgotMode(true)
    setResetCodeSent(false)
    setResetComplete(false)
    setResetOTP('')
    setNewPassword('')
    setConfirmNewPassword('')
    setResetError('')
    setResetMessage('')
  }

  function returnToSignIn() {
    setError('')
    navigate('/login', { replace: true, state: null })
    setForgotMode(false)
    setResetCodeSent(false)
    setResetComplete(false)
    setResetOTP('')
    setNewPassword('')
    setConfirmNewPassword('')
    setResetError('')
    setResetMessage('')
    setResetCooldown(0)
  }

  async function sendResetCode() {
    const normalizedEmail = email.trim().toLowerCase()
    setResetError('')
    setResetMessage('')

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setResetError('Enter a valid email address first.')
      return
    }

    if (resetCooldown > 0) return
    setResetLoading(true)

    try {
      const response = await apiFetch('/auth/password-reset/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail }),
      })
      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to request a reset code.'))
      }

      setEmail(normalizedEmail)
      setResetCodeSent(true)
      setResetOTP('')
      setResetCooldown(60)
      setResetMessage(
        'If an active account uses that email, a reset code has been sent. Check your inbox.',
      )
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : 'Unable to request a reset code.',
      )
    } finally {
      setResetLoading(false)
    }
  }

  async function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!resetCodeSent) {
      await sendResetCode()
      return
    }

    setResetError('')
    setResetMessage('')
    if (!/^\d{6}$/.test(resetOTP)) {
      setResetError('Enter the six-digit reset code.')
      return
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      setResetError('Your new password must be between 8 and 128 characters.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setResetError('The passwords do not match.')
      return
    }

    setResetLoading(true)
    try {
      const response = await apiFetch('/auth/password-reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: resetOTP,
          new_password: newPassword,
        }),
      })
      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to reset your password.'))
      }

      setPassword('')
      setResetOTP('')
      setNewPassword('')
      setConfirmNewPassword('')
      setForgotMode(false)
      setResetCodeSent(false)
      setResetComplete(false)
      setResetCooldown(0)
      navigate('/login', {
        replace: true,
        state: {
          passwordReset: true,
          email: email.trim().toLowerCase(),
        },
      })
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : 'Unable to reset your password.',
      )
    } finally {
      setResetLoading(false)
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
        variant="login"
      >
        {fromRegister?.registered && !error && (
          <div className="auth-alert" role="status">
            <span className="auth-alert-title">Account created</span>
            Sign in with your new password to continue.
          </div>
        )}

        {fromRegister?.passwordReset && !error && !forgotMode && (
          <div className="auth-alert" role="status">
            <span className="auth-alert-title">Password updated</span>
            Sign in with your new password to continue.
          </div>
        )}

        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            <span className="auth-alert-title">Sign-in failed</span>
            {error}
          </div>
        )}

        {forgotMode && (
          <div className="auth-reset-heading">
            <h2>{resetComplete ? 'Password updated' : 'Reset your password'}</h2>
            {!resetComplete && (
              <p>We’ll email a one-time code to verify your account.</p>
            )}
          </div>
        )}

        <form
          className="auth-form"
          onSubmit={forgotMode ? handlePasswordReset : handleSubmit}
        >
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
            onChange={(event) => {
              setEmail(event.currentTarget.value)
              if (forgotMode) {
                setResetCodeSent(false)
                setResetComplete(false)
                setResetOTP('')
                setResetMessage('')
                setResetError('')
                setResetCooldown(0)
              }
            }}
            required
          />

          {forgotMode ? (
            <>
              {resetCodeSent && !resetComplete && (
                <>
                  <TextInput
                    id="password-reset-otp"
                    name="otp"
                    labelText="Six-digit reset code"
                    placeholder="000000"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    value={resetOTP}
                    onChange={(event) => setResetOTP(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
                    required
                  />
                  <PasswordInput
                    id="new-password"
                    name="new_password"
                    labelText="New password"
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.currentTarget.value)}
                    required
                  />
                  <PasswordInput
                    id="confirm-new-password"
                    name="confirm_new_password"
                    labelText="Confirm new password"
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(event) => setConfirmNewPassword(event.currentTarget.value)}
                    required
                  />
                  <div className="auth-reset-code-actions">
                    <span className="auth-reset-message" role="status">
                      {resetMessage}
                    </span>
                    <button
                      type="button"
                      className="auth-text-link auth-reset-resend"
                      onClick={() => void sendResetCode()}
                      disabled={resetLoading || resetCooldown > 0}
                    >
                      {resetCooldown > 0
                        ? `Resend in ${resetCooldown}s`
                        : 'Resend code'}
                    </button>
                  </div>
                </>
              )}

              {resetComplete && (
                <div className="auth-alert" role="status">
                  <span className="auth-alert-title">Password reset complete</span>
                  {resetMessage}
                </div>
              )}

              {resetError && (
                <div className="auth-alert auth-alert--error" role="alert">
                  <span className="auth-alert-title">Password reset failed</span>
                  {resetError}
                </div>
              )}

              <Button
                type="submit"
                className="auth-primary-btn auth-submit-button"
                disabled={resetLoading || resetComplete}
              >
                {resetLoading
                  ? 'Please wait…'
                  : resetCodeSent
                    ? 'Update password'
                    : 'Send reset code'}
              </Button>
              <button
                type="button"
                className="auth-text-link auth-reset-back"
                onClick={returnToSignIn}
              >
                Back to sign in
              </button>
            </>
          ) : (
            <>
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
                  onClick={startPasswordReset}
                >
                  <span>Forgot password?</span>
                </button>
              </div>

              <Button
                type="submit"
                className="auth-primary-btn auth-submit-button"
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? (
                  <span className="auth-submit-content">
                    <span className="auth-submit-spinner" aria-hidden="true" />
                    <span>Signing in...</span>
                  </span>
                ) : 'Sign in'}
              </Button>
            </>
          )}
        </form>

        {!forgotMode && <p className="auth-switch">
          Don't have an account?{' '}
          <Link to="/register" className="auth-text-link">
            Create account
          </Link>
        </p>}
      </AuthLayout>
    </>
  )
}
