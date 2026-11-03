import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../lib/queryKeys'
import { adminApi } from '../services/adminApi'
import type { AdminProfile } from '../types/admin'

export function useAdminProfile() {
  return useQuery<AdminProfile>({
    queryKey: queryKeys.admin.profile,
    queryFn: ({ signal }) => adminApi.getProfile(signal),
    staleTime: 30_000,
  })
}