export type AdminProfile = {
  id: string
  full_name: string
  email: string
  role: string
  status: string
}

export type AdminDashboardStats = {
  number_of_users: number
  number_of_colleges: number
  number_of_listings: number
  number_of_reports: number
  sold_value: number | string
}

export type AdminUser = {
  id: string
  full_name: string
  email: string
  college_name: string | null
  role: string
  status: string
}

export type AdminListing = {
  id: string
  title: string
  seller_name: string
  college_name: string
  category_name: string | null
  price: number | string
  listing_type: 'sale' | 'free'
  status: string
  created_at: string
}

export type AdminCollege = {
  id: string
  name: string
  short_name: string | null
  city: string
  state: string
}

export type AdminCategory = {
  id: string
  name: string
  slug: string
  parent_id: string | null
  is_active: boolean
  created_at: string
}

export type AdminCollegeInput = {
  name: string
  short_name: string | null
  city: string
  state: string
}

export type AdminCategoryInput = {
  name: string
  slug: string
  parent_id?: string | null
}