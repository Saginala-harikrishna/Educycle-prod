import { Navigate, Outlet, useLocation } from 'react-router-dom'
import AdminHeader from '../components/AdminHeader'
import AdminSidebar from '../components/AdminSidebar'
import AdminLayoutSkeleton from '../components/AdminLayoutSkeleton'
import { useAdminProfile } from '../hooks/useAdminProfile'
import Seo from '../../../components/common/Seo'
import '../AdminPages.css'

export default function AdminLayout() {
  const location = useLocation()
  const { data: profile, isLoading, isError } = useAdminProfile()

  if (isLoading) return <AdminLayoutSkeleton />
  if (isError || !profile || profile.role !== 'admin' || profile.status !== 'active') {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }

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