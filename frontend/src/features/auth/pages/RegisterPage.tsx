
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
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
import './AuthPages.css'

type College = {
  id: string
  name: string
  short_name: string
  city: string
  state: string
}

type RegisterResponse = {
  id: string
  full_name: string
  email: string
  role: string
  status: string
}

function getErrorMessage(data: unknown): string {
  if (
    typeof data === 'object' &&
    data !== null &&
    'detail' in data
  ) {
    const detail = data.detail

    if (typeof detail === 'string') {
      return detail
    }

    if (Array.isArray(detail)) {
      return detail
        .map((item) =>
          typeof item === 'object' &&
          item !== null &&
          'msg' in item
            ? String(item.msg)
            : String(item),
        )
        .join('. ')
    }
  }

  return 'Registration failed. Please try again.'
}

export default function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [telegramUsername, setTelegramUsername] = useState('')
  const [telegramUserId, setTelegramUserId] = useState('')

  const [colleges, setColleges] = useState<College[]>([])
  const [collegeId, setCollegeId] = useState('')
  const [collegesLoading, setCollegesLoading] = useState(true)
  const [collegeError, setCollegeError] = useState('')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchColleges() {
      try {
        setCollegesLoading(true)
        setCollegeError('')

        const response = await apiFetch('/colleges/', {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Unable to load colleges (${response.status}).`)
        }

        const data: College[] = await response.json()
        setColleges(data)
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return
        }

        setCollegeError(
          err instanceof Error
            ? err.message
            : 'Unable to load colleges.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setCollegesLoading(false)
        }
      }
    }

    void fetchColleges()

    return () => controller.abort()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (password.length < 8) {
      setError('Your password must contain at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Your passwords do not match.')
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

    setSubmitting(true)

    const payload = {
      full_name: name.trim(),
      email: email.trim(),
      password,
      college_id: collegeId,
      phone: phone.trim() || null,
      telegram_username: telegramUsername.trim().replace(/^@/, '') || null,
      telegram_user_id: telegramUserId.trim() || null,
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

      const data: unknown = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(getErrorMessage(data))
      }

      const user = data as RegisterResponse

      setSuccess(
        `Account created successfully${user.full_name ? ` for ${user.full_name}` : ''}. You can now sign in.`,
      )

      setName('')
      setEmail('')
      setPhone('')
      setTelegramUsername('')
      setTelegramUserId('')
      setCollegeId('')
      setPassword('')
      setConfirmPassword('')
      setAcceptedTerms(false)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <Seo
        title="Create Account | EduCycle Campus Marketplace"
        description="Join EduCycle to connect with students at your college. Buy, sell, and reuse academic textbooks, equipment, and study materials."
        canonical="/register"
      />
      <header className="auth-header">
        <Link to="/" className="auth-brand">
          EduCycle<span>.</span>
        </Link>

        <Link to="/" className="auth-back-link">
          Back to home
        </Link>
      </header>

      <section
        className="auth-content register-content"
        aria-labelledby="register-title"
      >
        <p className="auth-eyebrow">JOIN EDUCYCLE</p>

        <h1 id="register-title">Create your account</h1>

        <p className="auth-description">
          Buy, sell and reuse academic essentials within your campus community.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <TextInput
            id="register-name"
            name="full_name"
            labelText="Full name"
            placeholder="Enter your full name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            required
          />

          <TextInput
            id="register-email"
            name="email"
            type="email"
            labelText="Email address"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            required
          />

          <TextInput
            id="register-phone"
            name="phone"
            type="tel"
            labelText="Phone number"
            placeholder="Enter your phone number"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.currentTarget.value)}
          />

          <div className="register-college-field">
            {collegesLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label className="cds--label" style={{ fontSize: 12 }}>College or university</label>
                <Skeleton variant="rectangular" width="100%" height={40} borderRadius={0} />
              </div>
            ) : (
              <ComboBox<College>
                id="register-college"
                titleText="College or university"
                placeholder="Search by college name, code or city"
                items={colleges}
                itemToString={(college) =>
                  college
                    ? `${college.name} (${college.short_name})`
                    : ''
                }
                selectedItem={
                  colleges.find((college) => college.id === collegeId) ?? null
                }
                onChange={({ selectedItem }) => {
                  setCollegeId(selectedItem?.id ?? '')
                }}
                shouldFilterItem={({ item, inputValue }) => {
                  const query = (inputValue ?? '').trim().toLowerCase()

                  if (!query) return true

                  return [
                    item.name,
                    item.short_name,
                    item.city,
                    item.state,
                  ].some((value) => value.toLowerCase().includes(query))
                }}
                disabled={Boolean(collegeError)}
              />
            )}

            {collegeError && (
              <div className="register-college-error">
                <p className="auth-error" role="alert">
                  {collegeError}
                </p>
                <Button
                  type="button"
                  kind="ghost"
                  size="sm"
                  onClick={() => window.location.reload()}
                >
                  Reload page
                </Button>
              </div>
            )}

            {!collegesLoading && !collegeError && colleges.length === 0 && (
              <p className="register-field-hint">
                No colleges are available yet.
              </p>
            )}

            {collegeId && (
              <p className="register-field-hint">
                {colleges.find((college) => college.id === collegeId)?.city}
                {', '}
                {colleges.find((college) => college.id === collegeId)?.state}
              </p>
            )}
          </div>

          <TextInput
            id="register-telegram-username"
            name="telegram_username"
            labelText="Telegram username"
            placeholder="@yourusername"
            value={telegramUsername}
            onChange={(event) =>
              setTelegramUsername(event.currentTarget.value)
            }
          />

          <TextInput
            id="register-telegram-user-id"
            name="telegram_user_id"
            labelText="Telegram user ID"
            placeholder="Enter your numeric Telegram ID"
            value={telegramUserId}
            onChange={(event) =>
              setTelegramUserId(event.currentTarget.value)
            }
          />

          <p className="register-field-hint">
            Telegram details are optional. Your username is not the same as
            your numeric Telegram user ID.
          </p>

          <PasswordInput
            id="register-password"
            name="password"
            labelText="Create password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            required
          />

          <PasswordInput
            id="register-confirm-password"
            name="confirmPassword"
            labelText="Confirm password"
            placeholder="Enter your password again"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.currentTarget.value)}
            required
          />

          <div className="auth-terms">
            <Checkbox
              id="register-terms"
              labelText="I agree to the Terms of Service and Privacy Policy"
              checked={acceptedTerms}
              onChange={(_, data) => setAcceptedTerms(data.checked)}
            />
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          {success && (
            <div className="register-success" role="status">
              <p>{success}</p>
              <Link to="/login" className="auth-text-link">
                Go to sign in
              </Link>
            </div>
          )}

          <Button
            type="submit"
            className="auth-submit-button"
            disabled={submitting || collegesLoading || Boolean(collegeError)}
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login" className="auth-text-link">
            Sign in
          </Link>
        </p>
      </section>

      <footer className="auth-footer">
        © EduCycle · Academic essentials, reused.
      </footer>
    </main>
  )
}
