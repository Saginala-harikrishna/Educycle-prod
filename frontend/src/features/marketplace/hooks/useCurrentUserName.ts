import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../../lib/api'

export type CurrentUser = {
  id?: string
  full_name: string
  email?: string
  role?: string
}

/**
 * Returns the current authenticated user with caching across route transitions.
 * Eliminates the split-second "Sign in" flicker when moving between pages.
 */
export function useCurrentUser() {
  const { data: user, isLoading } = useQuery<CurrentUser | null>({
    queryKey: ['currentUser'],
    queryFn: async ({ signal }) => {
      try {
        const response = await apiFetch('/auth/me', {
          method: 'GET',
          credentials: 'include',
          signal,
        })

        if (!response.ok) return null
        return (await response.json()) as CurrentUser
      } catch {
        return null
      }
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes across page transitions
    gcTime: 15 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  return {
    user: user ?? null,
    userName: user?.full_name?.trim() || null,
    isLoading,
  }
}

/**
 * Convenience hook returning the user's display name.
 */
export default function useCurrentUserName() {
  const { userName } = useCurrentUser()
  return userName
}