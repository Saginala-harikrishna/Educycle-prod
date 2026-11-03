import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import AdminConfirmDialog from '../components/AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import AdminStatusBadge from '../components/AdminStatusBadge'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminCategory } from '../types/admin'
import { queryKeys } from '../../../lib/queryKeys'

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient()
  const categoriesQuery = useQuery<AdminCategory[]>({
    queryKey: queryKeys.reference.categories,
    queryFn: ({ signal }) => adminApi.getCategories(signal),
    staleTime: 5 * 60 * 1000,
  })
  const categories = categoriesQuery.data ?? []
  const loading = categoriesQuery.isLoading
  const fetchError = categoriesQuery.error instanceof Error
    ? categoriesQuery.error.message
    : ''
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<AdminCategory | null>(null)
  const createMutation = useMutation({
    mutationFn: adminApi.createCategory,
    onSuccess: (created) => {
      queryClient.setQueryData<AdminCategory[]>(queryKeys.reference.categories, (current = []) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      )
    },
  })
  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteCategory,
    onSuccess: (_result, id) => {
      queryClient.setQueryData<AdminCategory[]>(queryKeys.reference.categories, (current = []) =>
        current.filter((category) => category.id !== id),
      )
    },
  })

  function updateName(value: string) {
    setName(value)
    setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
    try {
      await createMutation.mutateAsync({ name: name.trim(), slug: slug.trim() })
      setName(''); setSlug('')
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to create category.')
    }
  }

  async function handleDeleteCategory() {
    if (!selectedCategory) return
    setActionError('')
    try {
      await deleteMutation.mutateAsync(selectedCategory.id)
      setSelectedCategory(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to delete category.')
    }
  }

  const filtered = categories.filter((category) => `${category.name} ${category.slug}`.toLowerCase().includes(search.toLowerCase().trim()))
  const columns: AdminTableColumn<AdminCategory>[] = [
    { key: 'name', heading: 'Category', render: (category) => <strong>{category.name}</strong> },
    { key: 'slug', heading: 'Slug', render: (category) => <code className="admin-slug">{category.slug}</code> },
    { key: 'active', heading: 'Visibility', render: (category) => <AdminStatusBadge status={category.is_active ? 'Active' : 'Inactive'} /> },
    { key: 'created', heading: 'Added', render: (category) => new Date(category.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) },
    {
      key: 'action',
      heading: 'Action',
      render: (category) => (
        <button
          className="admin-text-button is-danger"
          type="button"
          onClick={() => {
            setActionError('')
            setSelectedCategory(category)
          }}
        >
          Delete
        </button>
      ),
    },
  ]

  return (
    <>
      <AdminPageHeader eyebrow="CATALOGUE" title="Categories" description="Organize the types of items members can list." />
      {fetchError && <p className="admin-inline-error" role="alert">{fetchError}</p>}
      {actionError && <p className="admin-inline-error" role="alert">{actionError}</p>}
      <section className="admin-panel admin-form-panel">
        <div className="admin-panel-heading"><div><h2>Add a category</h2><p>Use a short name and URL-friendly slug.</p></div></div>
        <form className="admin-create-form admin-category-form" onSubmit={handleSubmit}>
          <label>Category name<input value={name} onChange={(event) => updateName(event.target.value)} minLength={2} maxLength={100} required /></label>
          <label>Slug<input value={slug} onChange={(event) => setSlug(event.target.value)} pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={2} maxLength={120} required /></label>
          <button className="admin-button is-primary" type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? 'Adding…' : 'Add category'}</button>
        </form>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-toolbar">
          <span>{loading ? <Skeleton variant="text" width={85} height={14} style={{ display: 'inline-block' }} /> : `${categories.length} categories`}</span>
          <AdminSearchBar value={search} onChange={setSearch} placeholder="Search categories" />
        </div>
        <AdminDataTable rows={filtered} columns={columns} getRowKey={(category) => category.id} loading={loading} error={fetchError} emptyMessage="No categories match this search." />
      </section>

      <AdminConfirmDialog
        open={Boolean(selectedCategory)}
        title="Delete this category?"
        message={selectedCategory ? `Are you sure you want to delete "${selectedCategory.name}"? This action cannot be undone.` : ''}
        confirmLabel="Delete category"
        busy={deleteMutation.isPending}
        onCancel={() => setSelectedCategory(null)}
        onConfirm={() => void handleDeleteCategory()}
      />
    </>
  )
}