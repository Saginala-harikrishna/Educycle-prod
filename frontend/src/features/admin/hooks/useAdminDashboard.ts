import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../lib/queryKeys'
import { adminApi } from '../services/adminApi'
import type { AdminDashboardStats } from '../types/admin'

export function useAdminDashboard() {
  const query = useQuery<AdminDashboardStats>({
    queryKey: queryKeys.admin.dashboard,
    queryFn: ({ signal }) => adminApi.getDashboard(signal),
    staleTime: 30_000,
  })

  return {
    stats: query.data ?? null,
    loading: query.isLoading,
    error: query.error instanceof Error ? query.error.message : '',
  }
}