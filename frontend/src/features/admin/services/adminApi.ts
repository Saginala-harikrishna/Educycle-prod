import type {
  AdminCategory,
  AdminCategoryInput,
  AdminCollege,
  AdminCollegeInput,
  AdminDashboardStats,
  AdminListing,
  AdminProfile,
  AdminReport,
  AdminReportStatus,
  AdminUser,
} from '../types/admin'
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
  getProfile: () => request<AdminProfile>('/admin/me'),
  getDashboard: () => request<AdminDashboardStats>('/admin/dashboard'),
  getUsers: () => request<AdminUser[]>('/admin/users'),
  getReports: () => request<AdminReport[]>('/admin/reports'),
  updateReportStatus: (id: string, status: AdminReportStatus) =>
    request<AdminReport>(`/admin/reports/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateUserStatus: (id: string, status: string) =>
    request<AdminUser>(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getListings: () =>
    request<AdminListing[]>('/listings/?limit=100&offset=0'),
  getSoldListings: () => request<AdminListing[]>('/admin/sold-listings'),
  getFlaggedListings: () => request<AdminListing[]>('/admin/flagged-listings'),
  unflagListing: (id: string) =>
    request<void>(`/admin/listings/${id}`, { method: 'PATCH' }),
  removeListing: (id: string) =>
    request<void>(`/admin/listings/${id}`, { method: 'DELETE' }),
  getColleges: () => request<AdminCollege[]>('/colleges/'),
  createCollege: (college: AdminCollegeInput) =>
    request<AdminCollege>('/admin/add-college', {
      method: 'POST',
      body: JSON.stringify(college),
    }),
  deleteCollege: (id: string) =>
    request<void>(`/admin/colleges/${id}`, { method: 'DELETE' }),
  getCategories: () => request<AdminCategory[]>('/categories/'),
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