import { useEffect, useState } from 'react'
import { apiFetch } from '../../../lib/api'

type CurrentUser = {
  full_name: string
}

export default function useCurrentUserName() {
  const [userName, setUserName] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchCurrentUser() {
      try {
        const response = await apiFetch('/auth/me', {
          method: 'GET',
          credentials: 'include',
          signal: controller.signal,
        })

        if (!response.ok) return

        const user: CurrentUser = await response.json()
        if (user.full_name?.trim()) setUserName(user.full_name.trim())
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') {
          setUserName(null)
        }
      }
    }

    void fetchCurrentUser()

    return () => controller.abort()
  }, [])

  return userName
}