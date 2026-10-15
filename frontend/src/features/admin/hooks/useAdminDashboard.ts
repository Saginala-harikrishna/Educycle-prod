import { useEffect, useState } from 'react'
import { adminApi } from '../services/adminApi'
import type { AdminDashboardStats } from '../types/admin'

export function useAdminDashboard() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    adminApi
      .getDashboard()
      .then((data) => {
        if (active) setStats(data)
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : 'Unable to load dashboard.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return { stats, loading, error }
}