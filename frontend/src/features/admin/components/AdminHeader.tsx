import { useNavigate } from 'react-router-dom'
import { adminApi } from '../services/adminApi'
import type { AdminProfile } from '../types/admin'

type AdminHeaderProps = { profile: AdminProfile }

export default function AdminHeader({ profile }: AdminHeaderProps) {
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await adminApi.logout()
    } finally {
      navigate('/admin/login', { replace: true })
    }
  }

  return (
    <header className="admin-topbar">
      <span className="admin-topbar-context">Administration</span>
      <div className="admin-topbar-account">
        <span className="admin-avatar" aria-hidden="true">
          {profile.full_name.slice(0, 1).toUpperCase()}
        </span>
        <span className="admin-account-name">{profile.full_name}</span>
        <button type="button" onClick={handleLogout} className="admin-logout-button">
          Sign out
        </button>
      </div>
    </header>
  )
}