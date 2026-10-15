import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminPageHeader from '../components/AdminPageHeader'
import { adminApi } from '../services/adminApi'
import type { AdminProfile } from '../types/admin'

export default function AdminSettingsPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    adminApi.getProfile().then((data) => { if (active) setProfile(data) })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load administrator profile.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function handleLogout() {
    try {
      await adminApi.logout()
    } finally {
      navigate('/admin/login', { replace: true })
    }
  }

  return (
    <>
      <AdminPageHeader eyebrow="ACCOUNT" title="Settings" description="Review your administrator account and session." />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      <section className="admin-panel admin-settings-panel">
        <div className="admin-panel-heading"><div><h2>Administrator profile</h2><p>Account information associated with this session.</p></div></div>
        {loading ? <p className="admin-settings-loading" role="status">Loading profile…</p> : profile && (
          <dl className="admin-profile-list">
            <div><dt>Name</dt><dd>{profile.full_name}</dd></div>
            <div><dt>Email</dt><dd>{profile.email}</dd></div>
            <div><dt>Role</dt><dd className="admin-capitalize">{profile.role}</dd></div>
            <div><dt>Account status</dt><dd><span className="admin-status-badge status-active">{profile.status}</span></dd></div>
          </dl>
        )}
        <div className="admin-settings-actions"><button className="admin-button is-secondary" type="button" onClick={() => void handleLogout()}>Sign out of EduCycle</button></div>
      </section>
    </>
  )
}