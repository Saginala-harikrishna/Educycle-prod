import type {
  AdminCategory,
  AdminCategoryInput,
  AdminCollege,
  AdminCollegeInput,
  AdminDashboardStats,
  AdminListing,
  AdminProfile,
  AdminUser,
} from '../types/admin'
import type {
  DatabaseOverview,
  Errors,
  Overview,
  Performance,
  RequestDetail,
  RequestFilters,
  RequestsPage,
} from '../types/observability'
import { apiFetch } from '../../../lib/api'

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })

  if (!response.ok) {
    const result: unknown = await response.json().catch(() => null)
    const detail =
      typeof result === 'object' && result !== null && 'detail' in result
        ? result.detail
        : null
    throw new Error(
      typeof detail === 'string'
        ? detail
        : `Admin request failed (${response.status}).`,
    )
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export const adminApi = {
  getProfile: (signal?: AbortSignal) => request<AdminProfile>('/admin/me', { signal }),
  getDashboard: (signal?: AbortSignal) => request<AdminDashboardStats>('/admin/dashboard', { signal }),
  getObservabilityOverview: (minutes: number, signal?: AbortSignal) =>
    request<Overview>(`/admin/observability/overview?minutes=${minutes}`, { signal }),
  getObservabilityRequests: (
    minutes: number,
    limit: number,
    filters: RequestFilters,
    pageToken?: string,
    signal?: AbortSignal,
  ) => {
    const params = new URLSearchParams({ minutes: String(minutes), limit: String(limit) })
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') params.set(key, String(value))
    }
    if (pageToken) params.set('page_token', pageToken)
    return request<RequestsPage>(`/admin/observability/requests?${params}`, { signal })
  },
  getObservabilityRequest: (id: string, signal?: AbortSignal) =>
    request<RequestDetail>(`/admin/observability/requests/${encodeURIComponent(id)}`, { signal }),
  getObservabilityPerformance: (minutes: number, signal?: AbortSignal) =>
    request<Performance>(`/admin/observability/performance?minutes=${minutes}`, { signal }),
  getObservabilityErrors: (minutes: number, signal?: AbortSignal) =>
    request<Errors>(`/admin/observability/errors?minutes=${minutes}`, { signal }),
  getObservabilityDatabase: (minutes: number, signal?: AbortSignal) =>
    request<DatabaseOverview>(`/admin/observability/database?minutes=${minutes}`, { signal }),
  getUsers: (signal?: AbortSignal) => request<AdminUser[]>('/admin/users', { signal }),
  updateUserStatus: (id: string, status: string) =>
    request<AdminUser>(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getListings: (signal?: AbortSignal) =>
    request<AdminListing[]>('/admin/listings?limit=100&offset=0', { signal }),
  getSoldListings: (signal?: AbortSignal) => request<AdminListing[]>('/admin/sold-listings', { signal }),
  getFlaggedListings: (signal?: AbortSignal) => request<AdminListing[]>('/admin/flagged-listings', { signal }),
  unflagListing: (id: string) =>
    request<void>(`/admin/listings/${id}`, { method: 'PATCH' }),
  removeListing: (id: string) =>
    request<void>(`/admin/listings/${id}`, { method: 'DELETE' }),
  getColleges: (signal?: AbortSignal) => request<AdminCollege[]>('/colleges/', { signal }),
  createCollege: (college: AdminCollegeInput) =>
    request<AdminCollege>('/admin/add-college', {
      method: 'POST',
      body: JSON.stringify(college),
    }),
  deleteCollege: (id: string) =>
    request<void>(`/admin/colleges/${id}`, { method: 'DELETE' }),
  getCategories: (signal?: AbortSignal) => request<AdminCategory[]>('/categories/', { signal }),
  createCategory: (category: AdminCategoryInput) =>
    request<AdminCategory>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify(category),
    }),
  deleteCategory: (id: string) =>
    request<void>(`/admin/categories/${id}`, { method: 'DELETE' }),
  logout: () =>
    request<void>('/auth/logout', { method: 'POST' }),
}