import { apiFetch } from './api'
import { queryKeys } from './queryKeys'

export type CurrentUser = {
  id?: string
  full_name: string
  email: string
  role?: string
  telegram_username?: string | null
  college_name?: string | null
}

export const currentUserQueryKey = queryKeys.currentUser

export async function fetchCurrentUser(signal?: AbortSignal): Promise<CurrentUser | null> {
  const response = await apiFetch('/auth/me', {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  if (response.status === 401) return null
  if (!response.ok) {
    throw new Error(`Unable to verify your session (${response.status}).`)
  }

  return response.json() as Promise<CurrentUser>
}