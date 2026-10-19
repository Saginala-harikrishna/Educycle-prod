import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import AdminHeader from '../components/AdminHeader'
import AdminSidebar from '../components/AdminSidebar'
import AdminLayoutSkeleton from '../components/AdminLayoutSkeleton'
import { adminApi } from '../services/adminApi'
import type { AdminProfile } from '../types/admin'
import Seo from '../../../components/common/Seo'
import '../AdminPages.css'

export default function AdminLayout() {
  const location = useLocation()
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [checking, setChecking] = useState(true)
  const [unauthorized, setUnauthorized] = useState(false)

  useEffect(() => {
    let active = true

    adminApi
      .getProfile()
      .then((admin) => {
        if (active && admin.role === 'admin' && admin.status === 'active') setProfile(admin)
        else if (active) setUnauthorized(true)
      })
      .catch(() => {
        if (active) setUnauthorized(true)
      })
      .finally(() => {
        if (active) setChecking(false)
      })

    return () => {
      active = false
    }
  }, [location.pathname])

  if (checking) return <AdminLayoutSkeleton />
  if (unauthorized || !profile) return <Navigate to="/admin/login" replace state={{ from: location }} />

  return (
    <div className="admin-shell">
      <Seo title="Admin Dashboard" noIndex />
      <AdminSidebar />
      <div className="admin-main-column">
        <AdminHeader profile={profile} />
        <main className="admin-workspace"><Outlet /></main>
      </div>
    </div>
  )
}