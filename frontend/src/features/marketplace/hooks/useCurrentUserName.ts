import { useQuery } from '@tanstack/react-query'
import {
  currentUserQueryKey,
  fetchCurrentUser,
  type CurrentUser,
} from '../../../lib/currentUser'

/**
 * Returns the current authenticated user with caching across route transitions.
 * Eliminates the split-second "Sign in" flicker when moving between pages.
 */
export function useCurrentUser() {
  const { data: user, isLoading, isError, error, refetch } = useQuery<CurrentUser | null>({
    queryKey: currentUserQueryKey,
    queryFn: ({ signal }) => fetchCurrentUser(signal),
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes across page transitions
    gcTime: 15 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  return {
    user: user ?? null,
    userName: user?.full_name?.trim() || null,
    isLoading,
    isError,
    error,
    refetch,
  }
}

/**
 * Convenience hook returning the user's display name.
 */
export default function useCurrentUserName() {
  const { userName } = useCurrentUser()
  return userName
}