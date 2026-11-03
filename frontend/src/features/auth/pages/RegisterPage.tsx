import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../lib/queryKeys'
import {
  Button,
  Checkbox,
  ComboBox,
  PasswordInput,
  TextInput,
} from '@carbon/react'
import { apiFetch } from '../../../lib/api'
import Seo from '../../../components/common/Seo'
import Skeleton from '../../../components/common/Skeleton'
import VerifiedIcon from '@mui/icons-material/Verified'
import AuthLayout from './AuthLayout'
import { getErrorMessage, readResponse } from './authUtils'
import './AuthPages.css'

type College = {
  id: string
  name: string
  short_name: string | null
  city: string
  state: string
}

type OTPVerificationResponse = {
  message: string
  email_verification_token: string
  expires_in_seconds?: number
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [telegramUsername, setTelegramUsername] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [telegramUsernameError, setTelegramUsernameError] = useState('')

  const [collegeId, setCollegeId] = useState('')

  const {
    data: colleges = [],
    isLoading: collegesLoading,
    error: collegesQueryError,
    refetch: refetchColleges,
  } = useQuery<College[]>({
    queryKey: queryKeys.reference.colleges,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const response = await apiFetch('/colleges/', { signal })
      if (!response.ok) {
        throw new Error(`Unable to load colleges (${response.status}).`)
      }
      return response.json()
    },
  })

  const collegeError = collegesQueryError instanceof Error
    ? collegesQueryError.message
    : collegesQueryError
      ? 'Unable to load colleges.'
      : ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)

  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpSending, setOtpSending] = useState(false)
  const [otpVerifying, setOtpVerifying] = useState(false)
  const [otpCooldown, setOtpCooldown] = useState(0)
  const [emailVerificationToken, setEmailVerificationToken] = useState('')
  const [otpMessage, setOtpMessage] = useState('')

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const registrationInFlight = useRef(false)

  const emailVerified = Boolean(emailVerificationToken)

  useEffect(() => {
    if (otpCooldown <= 0) return

    const intervalId = window.setInterval(() => {
      setOtpCooldown((current) => Math.max(0, current - 1))
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [otpCooldown])

  function handleEmailChange(value: string) {
    setEmail(value)
    setEmailVerificationToken('')
    setOtp('')
    setOtpSent(false)
    setOtpCooldown(0)
    setOtpMessage('')
    setError('')
  }

  async function handleSendOTP() {
    const normalizedEmail = email.trim().toLowerCase()

    setError('')
    setOtpMessage('')

    if (!normalizedEmail) {
      setError('Enter your email address first.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.')
      return
    }

    if (otpCooldown > 0) return

    setOtpSending(true)

    try {
      const response = await apiFetch('/auth/register/send-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email: normalizedEmail }),
      })

      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(getErrorMessage(data))
      }

      setEmail(normalizedEmail)
      setOtpSent(true)
      setOtp('')
      setOtpCooldown(60)
      setOtpMessage('Verification code sent. Check your email inbox.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send the verification code.',
      )
    } finally {
      setOtpSending(false)
    }
  }

  async function handleVerifyOTP() {
    const normalizedEmail = email.trim().toLowerCase()

    setError('')
    setOtpMessage('')

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the six-digit verification code.')
      return
    }

    setOtpVerifying(true)

    try {
      const response = await apiFetch('/auth/register/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: normalizedEmail,
          otp,
        }),
      })

      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(getErrorMessage(data))
      }

      const result = data as OTPVerificationResponse

      if (
        typeof result.email_verification_token !== 'string' ||
        !result.email_verification_token
      ) {
        throw new Error(
          'Verification token missing from response. Please retry.',
        )
      }

      setEmailVerificationToken(result.email_verification_token)
      setOtp('')
      setOtpMessage('Email verified.')
      setError('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to verify code. Please try again.',
      )
    } finally {
      setOtpVerifying(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (registrationInFlight.current) return
    setError('')
    setPhoneError('')
    setTelegramUsernameError('')

    if (!emailVerificationToken) {
      setError('Please verify your email address before registering.')
      return
    }

    if (password.length < 8) {
      setError('Your password must contain at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Policy.')
      return
    }

    if (!collegeId) {
      setError('Please select your college or university.')
      return
    }

    const normalizedPhone = phone.replace(/[\s()-]/g, '')
    if (!/^\+?\d{7,15}$/.test(normalizedPhone)) {
      setPhoneError('Enter a valid phone number with 7 to 15 digits.')
      return
    }
    setPhoneError('')

    const normalizedTelegramUsername = telegramUsername.trim().replace(/^@/, '')
    if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(normalizedTelegramUsername)) {
      setTelegramUsernameError(
        'Enter a 5–32 character Telegram username starting with a letter.',
      )
      return
    }
    setTelegramUsernameError('')

    registrationInFlight.current = true
    setSubmitting(true)

    const payload = {
      full_name: name.trim(),
      email: email.trim().toLowerCase(),
      email_verification_token: emailVerificationToken,
      password,
      college_id: collegeId,
      phone: normalizedPhone,
      telegram_username: normalizedTelegramUsername,
    }

    try {
      const response = await apiFetch('/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(getErrorMessage(data))
      }

      navigate('/login', {
        replace: true,
        state: { registered: true, email: payload.email },
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      )
    } finally {
      registrationInFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <>
      <Seo
        title="Create Account | EduCycle Campus Marketplace"
        description="Join EduCycle to connect with students at your college. Buy, sell, and reuse academic textbooks, equipment, and study materials."
        canonical="/register"
      />

      <AuthLayout
        titleId="register-title"
        title="Create account"
        description="Buy, sell and reuse academic essentials within your campus community."
        wide
        variant="register"
      >

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {/* Full Name */}
          <div className="auth-field">
            <TextInput
              id="register-name"
              name="full_name"
              labelText="Full Name"
              placeholder="Enter your full name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              required
            />
          </div>

          {/* Email Row with Beside Action Button */}
          <div className="auth-field">
            <div className="register-inline-row">
              <div className="register-input-flex">
                <TextInput
                  id="register-email"
                  name="email"
                  type="email"
                  labelText="Email"
                  placeholder="example@gmail.com"
                  autoComplete="email"
                  value={email}
                  readOnly={emailVerified}
                  onChange={(e) => handleEmailChange(e.currentTarget.value)}
                  required
                />
              </div>

              <div className="register-action-col">
                {emailVerified ? (
                  <div className="auth-verified-badge" role="status">
                    <VerifiedIcon></VerifiedIcon>
                  </div>
                ) : (
                  <Button
                    type="button"
                    kind="secondary"
                    className="auth-action-btn"
                    onClick={handleSendOTP}
                    disabled={
                      otpSending || otpVerifying || otpCooldown > 0 || !email
                    }
                  >
                    {otpSending
                      ? 'Sending...'
                      : otpCooldown > 0
                        ? `${otpCooldown}s`
                        : otpSent
                          ? 'Resend'
                          : 'Send Code'}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* OTP Verification Row with Beside Action Button */}
          {otpSent && !emailVerified && (
            <div className="auth-field auth-otp-field">
              <div className="register-inline-row">
                <div className="register-input-flex">
                  <TextInput
                    id="register-otp"
                    name="otp"
                    labelText="Verification Code"
                    placeholder="6-digit code"
                    value={otp}
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    onChange={(e) =>
                      setOtp(
                        e.currentTarget.value.replace(/\D/g, '').slice(0, 6),
                      )
                    }
                  />
                </div>

                <div className="register-action-col">
                  <Button
                    type="button"
                    kind="secondary"
                    className="auth-action-btn"
                    onClick={handleVerifyOTP}
                    disabled={otpVerifying || otpSending || otp.length !== 6}
                  >
                    {otpVerifying ? 'Verifying...' : 'Verify'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {otpMessage && (
            <p
              className={
                emailVerified
                  ? 'auth-status-msg auth-status-verified'
                  : 'auth-status-msg'
              }
              role="status"
            >
              {otpMessage}
            </p>
          )}

          {/* College Dropdown */}
          <div className="auth-field register-college-field">
            {collegesLoading ? (
              <div className="auth-skeleton-field">
                <label className="cds--label">College or University</label>
                <Skeleton
                  variant="rectangular"
                  width="100%"
                  height={40}
                  borderRadius={4}
                />
              </div>
            ) : (
              <ComboBox<College>
                id="register-college"
                titleText="College or University"
                placeholder="Search college name or city"
                items={colleges}
                itemToString={(c) => c ? `${c.name}${c.short_name ? ` (${c.short_name})` : ''}` : ''}
                selectedItem={
                  colleges.find((c) => c.id === collegeId) ?? null
                }
                onChange={({ selectedItem }) => {
                  setCollegeId(selectedItem?.id ?? '')
                }}
                shouldFilterItem={({ item, inputValue }) => {
                  const query = (inputValue ?? '').trim().toLowerCase()
                  if (!query) return true
                  return [
                    item.name,
                    item.short_name ?? '',
                    item.city,
                    item.state,
                  ].some((val) => val.toLowerCase().includes(query))
                }}
                disabled={Boolean(collegeError)}
              />
            )}

            {collegeError && (
              <div className="register-college-error">
                <span className="auth-error-inline">{collegeError}</span>
                <button
                  type="button"
                  className="auth-sub-link"
                  onClick={() => void refetchColleges()}
                  disabled={collegesLoading}
                >
                  {collegesLoading ? 'Retrying…' : 'Retry'}
                </button>
              </div>
            )}

            {collegeId && !collegeError && (
              <p className="auth-field-hint">
                {colleges.find((c) => c.id === collegeId)?.city},{' '}
                {colleges.find((c) => c.id === collegeId)?.state}
              </p>
            )}
          </div>

          {/* Required contact details */}
          <div className="auth-row">
            <div className="auth-field">
              <TextInput
                id="register-phone"
                name="phone"
                type="tel"
                labelText="Phone number"
                placeholder="e.g. +91 9876543210"
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                required
                invalid={Boolean(phoneError)}
                invalidText={phoneError}
                onChange={(e) => {
                  setPhone(e.currentTarget.value)
                  setPhoneError('')
                }}
              />
            </div>
            <div className="auth-field">
              <TextInput
                id="register-telegram-username"
                name="telegram_username"
                labelText="Telegram username"
                placeholder="@username"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={telegramUsername}
                required
                invalid={Boolean(telegramUsernameError)}
                invalidText={telegramUsernameError}
                onChange={(e) => {
                  setTelegramUsername(e.currentTarget.value)
                  setTelegramUsernameError('')
                }}
              />
              <p className="register-telegram-notice">
                <span>Important:</span> Enter a valid Telegram username. Buyers
                can contact you about your listings through this username only.{' '}
                If you need help creating a username,{' '}
                <a
                  href="https://youtu.be/50QGwfRIreI?si=N9MzfRmsrXGdzbWC"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  watch this video
                </a>
                .
              </p>
            </div>
          </div>

          {/* Passwords */}
          <div className="auth-row">
            <PasswordInput
              id="register-password"
              name="password"
              labelText="Password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              required
            />
            <PasswordInput
              id="register-confirm-password"
              name="confirmPassword"
              labelText="Confirm Password"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.currentTarget.value)}
              required
            />
          </div>

          {/* Terms & Conditions */}
          <div className="auth-terms">
            <Checkbox
              id="register-terms"
              labelText="I agree to the Terms of Service and Privacy Policy"
              checked={acceptedTerms}
              onChange={(_, data) => setAcceptedTerms(data.checked)}
            />
          </div>

          {/* Error Message */}
          {error && (
            <p className="auth-error-msg" role="alert">
              {error}
            </p>
          )}

          {/* Primary CTA Button */}
          <Button
            type="submit"
            className="auth-primary-btn"
            disabled={
              submitting ||
              collegesLoading ||
              Boolean(collegeError) ||
              !emailVerified
            }
            aria-busy={submitting}
          >
            {submitting ? (
              <span className="auth-submit-content">
                <span className="auth-submit-spinner" aria-hidden="true" />
                <span>Creating account...</span>
              </span>
            ) : 'Create Account'}
          </Button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login" className="auth-text-link">
            Sign In
          </Link>
        </p>
      </AuthLayout>
    </>
  )
}