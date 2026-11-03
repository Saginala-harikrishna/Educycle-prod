import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import AdminConfirmDialog from '../components/AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import AdminStatusBadge from '../components/AdminStatusBadge'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminUser } from '../types/admin'
import { queryKeys } from '../../../lib/queryKeys'
import { getSessionGeneration, isCurrentSession } from '../../../lib/sessionCache'

export default function AdminUsersPage() {
  const queryClient = useQueryClient()
  const usersQuery = useQuery<AdminUser[]>({
    queryKey: queryKeys.admin.users,
    queryFn: ({ signal }) => adminApi.getUsers(signal),
  })
  const users = usersQuery.data ?? []
  const loading = usersQuery.isLoading
  const fetchError = usersQuery.error instanceof Error ? usersQuery.error.message : ''
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<AdminUser | null>(null)
  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApi.updateUserStatus(id, status),
    onMutate: () => ({ sessionGeneration: getSessionGeneration() }),
    onSuccess: (updated, _variables, context) => {
      if (!context || !isCurrentSession(context.sessionGeneration)) return
      queryClient.setQueryData<AdminUser[]>(queryKeys.admin.users, (current = []) =>
        current.map((user) => user.id === updated.id ? updated : user),
      )
    },
  })

  const filtered = users.filter((user) =>
    `${user.full_name} ${user.email} ${user.college_name ?? ''} ${user.role} ${user.status}`.toLowerCase().includes(search.toLowerCase().trim()),
  )

  async function updateStatus() {
    if (!selected) return
    setActionError('')
    const nextStatus = selected.status === 'active' ? 'suspended' : 'active'
    try {
      await updateMutation.mutateAsync({ id: selected.id, status: nextStatus })
      setSelected(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to update user.')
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
        busy={updateMutation.isPending}
        onCancel={() => setSelected(null)}
        onConfirm={() => void updateStatus()}
      />
    </>
  )
}