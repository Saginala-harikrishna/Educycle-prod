import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import AdminConfirmDialog from '../components/AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminCollege } from '../types/admin'
import { queryKeys } from '../../../lib/queryKeys'

export default function AdminCollegesPage() {
  const queryClient = useQueryClient()
  const collegesQuery = useQuery<AdminCollege[]>({
    queryKey: queryKeys.reference.colleges,
    queryFn: ({ signal }) => adminApi.getColleges(signal),
    staleTime: 5 * 60 * 1000,
  })
  const colleges = collegesQuery.data ?? []
  const loading = collegesQuery.isLoading
  const fetchError = collegesQuery.error instanceof Error
    ? collegesQuery.error.message
    : ''
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [selectedCollege, setSelectedCollege] = useState<AdminCollege | null>(null)
  const createMutation = useMutation({
    mutationFn: adminApi.createCollege,
    onSuccess: (created) => {
      queryClient.setQueryData<AdminCollege[]>(queryKeys.reference.colleges, (current = []) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      )
    },
  })
  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteCollege,
    onSuccess: (_result, id) => {
      queryClient.setQueryData<AdminCollege[]>(queryKeys.reference.colleges, (current = []) =>
        current.filter((college) => college.id !== id),
      )
    },
  })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
    try {
      await createMutation.mutateAsync({ name: name.trim(), short_name: shortName.trim() || null, city: city.trim(), state: state.trim() })
      setName(''); setShortName(''); setCity(''); setState('')
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to create college.')
    }
  }

  async function handleDeleteCollege() {
    if (!selectedCollege) return
    setActionError('')
    try {
      await deleteMutation.mutateAsync(selectedCollege.id)
      setSelectedCollege(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to delete college.')
    }
  }

  const filtered = colleges.filter((college) => `${college.name} ${college.short_name ?? ''} ${college.city} ${college.state}`.toLowerCase().includes(search.toLowerCase().trim()))
  const columns: AdminTableColumn<AdminCollege>[] = [
    { key: 'name', heading: 'College', render: (college) => <div className="admin-user-cell"><strong>{college.name}</strong><span>{college.short_name || 'No short name'}</span></div> },
    { key: 'city', heading: 'City', render: (college) => college.city },
    { key: 'state', heading: 'State', render: (college) => college.state },
    {
      key: 'action',
      heading: 'Action',
      render: (college) => (
        <button
          className="admin-text-button is-danger"
          type="button"
          onClick={() => {
            setActionError('')
            setSelectedCollege(college)
          }}
        >
          Delete
        </button>
      ),
    },
  ]

  return (
    <>
      <AdminPageHeader eyebrow="CAMPUS DIRECTORY" title="Colleges" description="Browse registered campuses and add new communities." />
      {fetchError && <p className="admin-inline-error" role="alert">{fetchError}</p>}
      {actionError && <p className="admin-inline-error" role="alert">{actionError}</p>}
      <section className="admin-panel admin-form-panel">
        <div className="admin-panel-heading"><div><h2>Add a college</h2><p>New colleges become available to marketplace members.</p></div></div>
        <form className="admin-create-form" onSubmit={handleSubmit}>
          <label>College name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required /></label>
          <label>Short name <span>(optional)</span><input value={shortName} onChange={(event) => setShortName(event.target.value)} maxLength={50} /></label>
          <label>City<input value={city} onChange={(event) => setCity(event.target.value)} maxLength={100} required /></label>
          <label>State<input value={state} onChange={(event) => setState(event.target.value)} maxLength={100} required /></label>
          <button className="admin-button is-primary" type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? 'Adding…' : 'Add college'}</button>
        </form>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-toolbar">
          <span>{loading ? <Skeleton variant="text" width={75} height={14} style={{ display: 'inline-block' }} /> : `${colleges.length} colleges`}</span>
          <AdminSearchBar value={search} onChange={setSearch} placeholder="Search college or location" />
        </div>
        <AdminDataTable rows={filtered} columns={columns} getRowKey={(college) => college.id} loading={loading} error={fetchError} emptyMessage="No colleges match this search." />
      </section>

      <AdminConfirmDialog
        open={Boolean(selectedCollege)}
        title="Delete this college?"
        message={selectedCollege ? `Are you sure you want to delete "${selectedCollege.name}"? This action cannot be undone.` : ''}
        confirmLabel="Delete college"
        busy={deleteMutation.isPending}
        onCancel={() => setSelectedCollege(null)}
        onConfirm={() => void handleDeleteCollege()}
      />
    </>
  )
}