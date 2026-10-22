import { useEffect, useState, type FormEvent } from 'react'
import AdminConfirmDialog from '../components/AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminCollege } from '../types/admin'

export default function AdminCollegesPage() {
  const [colleges, setColleges] = useState<AdminCollege[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [saving, setSaving] = useState(false)
  const [selectedCollege, setSelectedCollege] = useState<AdminCollege | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    adminApi.getColleges().then((data) => { if (active) setColleges(data) })
      .catch((reason: unknown) => { if (active) setFetchError(reason instanceof Error ? reason.message : 'Unable to load colleges.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    try {
      const created = await adminApi.createCollege({ name: name.trim(), short_name: shortName.trim() || null, city: city.trim(), state: state.trim() })
      setColleges((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)))
      setName(''); setShortName(''); setCity(''); setState('')
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to create college.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteCollege() {
    if (!selectedCollege) return
    setDeleting(true)
    setActionError('')
    try {
      await adminApi.deleteCollege(selectedCollege.id)
      setColleges((current) => current.filter((c) => c.id !== selectedCollege.id))
      setSelectedCollege(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to delete college.')
    } finally {
      setDeleting(false)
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
          <button className="admin-button is-primary" type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add college'}</button>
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
        busy={deleting}
        onCancel={() => setSelectedCollege(null)}
        onConfirm={() => void handleDeleteCollege()}
      />
    </>
  )
}