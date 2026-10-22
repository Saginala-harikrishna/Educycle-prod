import { useEffect, useState } from 'react'
import AdminConfirmDialog from '../components/AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import AdminStatusBadge from '../components/AdminStatusBadge'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminUser } from '../types/admin'

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<AdminUser | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    adminApi.getUsers().then((data) => { if (active) setUsers(data) })
      .catch((reason: unknown) => { if (active) setFetchError(reason instanceof Error ? reason.message : 'Unable to load users.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const filtered = users.filter((user) =>
    `${user.full_name} ${user.email} ${user.college_name ?? ''} ${user.role} ${user.status}`.toLowerCase().includes(search.toLowerCase().trim()),
  )

  async function updateStatus() {
    if (!selected) return
    setSaving(true)
    setActionError('')
    const nextStatus = selected.status === 'active' ? 'suspended' : 'active'
    try {
      const updated = await adminApi.updateUserStatus(selected.id, nextStatus)
      setUsers((current) => current.map((user) => user.id === updated.id ? updated : user))
      setSelected(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to update user.')
    } finally {
      setSaving(false)
    }
  }

  const columns: AdminTableColumn<AdminUser>[] = [
    { key: 'user', heading: 'User', render: (user) => <div className="admin-user-cell"><strong>{user.full_name}</strong><span>{user.email}</span></div> },
    { key: 'college', heading: 'College', render: (user) => user.college_name ?? 'Not assigned' },
    { key: 'role', heading: 'Role', render: (user) => <span className="admin-capitalize">{user.role}</span> },
    { key: 'status', heading: 'Status', render: (user) => <AdminStatusBadge status={user.status} /> },
    { key: 'action', heading: 'Access', render: (user) => user.role === 'admin' ? <span className="admin-muted">Protected</span> : <button className="admin-text-button" type="button" onClick={() => { setActionError(''); setSelected(user); }}>{user.status === 'active' ? 'Suspend' : 'Activate'}</button> },
  ]

  return (
    <>
      <AdminPageHeader eyebrow="PEOPLE" title="Users" description="Review member accounts and manage access to the marketplace." />
      {fetchError && <p className="admin-inline-error" role="alert">{fetchError}</p>}
      {actionError && <p className="admin-inline-error" role="alert">{actionError}</p>}
      <section className="admin-panel">
        <div className="admin-panel-toolbar">
          <span>{loading ? <Skeleton variant="text" width={75} height={14} style={{ display: 'inline-block' }} /> : `${users.length} accounts`}</span>
          <AdminSearchBar value={search} onChange={setSearch} placeholder="Search name, email, college or role" />
        </div>
        <AdminDataTable rows={filtered} columns={columns} getRowKey={(user) => user.id} loading={loading} error={fetchError} emptyMessage="No users match this search." />
      </section>
      <AdminConfirmDialog
        open={Boolean(selected)}
        title={selected?.status === 'active' ? 'Suspend this account?' : 'Reactivate this account?'}
        message={selected ? `${selected.full_name} will ${selected.status === 'active' ? 'lose' : 'regain'} access to the marketplace.` : ''}
        confirmLabel={selected?.status === 'active' ? 'Suspend account' : 'Reactivate account'}
        busy={saving}
        onCancel={() => setSelected(null)}
        onConfirm={() => void updateStatus()}
      />
    </>
  )
}