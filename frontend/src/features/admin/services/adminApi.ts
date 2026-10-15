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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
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
  getProfile: () => request<AdminProfile>('/api/admin/me'),
  getDashboard: () => request<AdminDashboardStats>('/api/admin/dashboard'),
  getUsers: () => request<AdminUser[]>('/api/admin/users'),
  updateUserStatus: (id: string, status: string) =>
    request<AdminUser>(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getListings: () =>
    request<AdminListing[]>('/api/listings/?limit=100&offset=0'),
  getColleges: () => request<AdminCollege[]>('/api/colleges/'),
  createCollege: (college: AdminCollegeInput) =>
    request<AdminCollege>('/api/admin/add-college', {
      method: 'POST',
      body: JSON.stringify(college),
    }),
  getCategories: () => request<AdminCategory[]>('/api/categories/'),
  createCategory: (category: AdminCategoryInput) =>
    request<AdminCategory>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(category),
    }),
  logout: () =>
    request<void>('/api/auth/logout', { method: 'POST' }),
}