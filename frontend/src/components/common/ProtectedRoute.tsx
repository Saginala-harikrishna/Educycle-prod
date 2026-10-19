import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { apiFetch } from '../../lib/api'
import Skeleton from './Skeleton'

interface ProtectedRouteProps {
  children: React.ReactNode
}

type AuthState = 'loading' | 'authenticated' | 'unauthenticated'

/**
 * Route protection shell skeleton.
 * Shown during initial authentication verification to avoid abrupt flashes or layout jumps.
 * Reference: https://mui.com/material-ui/react-skeleton/
 */
function ProtectedRouteSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Verifying your session"
      style={{
        minHeight: '100vh',
        background: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top navbar placeholder */}
      <header
        style={{
          height: 64,
          padding: '0 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f0f0f0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Skeleton variant="rounded" width={110} height={24} borderRadius={4} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Skeleton variant="circular" width={32} height={32} />
          <Skeleton variant="rounded" width={80} height={32} borderRadius={16} />
        </div>
      </header>

      {/* Main page skeleton */}
      <main
        style={{
          flex: 1,
          width: 'min(100% - 48px, 1200px)',
          margin: '0 auto',
          padding: '40px 0',
        }}
      >
        {/* Eyebrow & Page title */}
        <Skeleton variant="text" width={100} height={12} style={{ marginBottom: 12 }} />
        <Skeleton variant="text" width={240} height={32} style={{ marginBottom: 14 }} />
        <Skeleton variant="text" width={360} height={14} style={{ marginBottom: 36 }} />

        {/* Card grid skeleton */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: 20,
          }}
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              style={{
                borderRadius: 8,
                border: '1px solid #f0f0f0',
                overflow: 'hidden',
                background: '#fff',
              }}
            >
              <Skeleton variant="rectangular" width="100%" height={160} />
              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Skeleton variant="text" width={60} height={10} />
                <Skeleton variant="text" width="85%" height={14} />
                <Skeleton variant="text" width="60%" height={14} />
                <Skeleton variant="text" width={70} height={18} style={{ marginTop: 4 }} />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

/**
 * Wraps a route so it is only accessible to authenticated users.
 * - While checking auth: renders ProtectedRouteSkeleton.
 * - If unauthenticated: redirects to /login, preserving the intended path.
 * - If authenticated: renders children.
 */
export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const location = useLocation()
  const [authState, setAuthState] = useState<AuthState>('loading')

  useEffect(() => {
    const controller = new AbortController()

    apiFetch('/auth/me', {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    })
      .then((response) => {
        if (response.status === 401) {
          setAuthState('unauthenticated')
        } else if (response.ok) {
          setAuthState('authenticated')
        } else {
          // Any other non-ok status (e.g. 500) — fail open; let the page handle it
          setAuthState('authenticated')
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return
        // Network error — let the page handle it rather than hard-blocking
        setAuthState('authenticated')
      })

    return () => controller.abort()
  }, [])

  if (authState === 'loading') {
    return <ProtectedRouteSkeleton />
  }

  if (authState === 'unauthenticated') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return <>{children}</>
}
