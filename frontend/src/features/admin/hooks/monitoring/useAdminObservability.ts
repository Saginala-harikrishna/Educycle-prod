import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/adminApi'
import type { RequestFilters } from '../../types/observability'

export type MonitoringSection = 'overview' | 'requests' | 'performance' | 'errors' | 'database'

export function useAdminObservability(
  section: MonitoringSection,
  minutes: number,
  filters: RequestFilters,
  pageToken: string | undefined,
  selectedRequestId: string | null,
) {
  const overview = useQuery({
    queryKey: ['admin', 'observability', 'overview', minutes],
    queryFn: ({ signal }) => adminApi.getObservabilityOverview(minutes, signal),
    staleTime: 20_000,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const requests = useQuery({
    queryKey: ['admin', 'observability', 'requests', minutes, filters, pageToken],
    queryFn: ({ signal }) => adminApi.getObservabilityRequests(minutes, 50, filters, pageToken, signal),
    enabled: section === 'requests',
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const detail = useQuery({
    queryKey: ['admin', 'observability', 'request', selectedRequestId],
    queryFn: ({ signal }) => adminApi.getObservabilityRequest(selectedRequestId!, signal),
    enabled: selectedRequestId !== null,
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const performance = useQuery({
    queryKey: ['admin', 'observability', 'performance', minutes],
    queryFn: ({ signal }) => adminApi.getObservabilityPerformance(minutes, signal),
    enabled: section === 'performance',
    staleTime: 20_000,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const errors = useQuery({
    queryKey: ['admin', 'observability', 'errors', minutes],
    queryFn: ({ signal }) => adminApi.getObservabilityErrors(minutes, signal),
    enabled: section === 'errors',
    staleTime: 20_000,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const database = useQuery({
    queryKey: ['admin', 'observability', 'database', minutes],
    queryFn: ({ signal }) => adminApi.getObservabilityDatabase(minutes, signal),
    enabled: section === 'database',
    staleTime: 20_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  return { overview, requests, detail, performance, errors, database }
}