import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import AdminConfirmDialog from '../components/AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import AdminStatusBadge from '../components/AdminStatusBadge'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminListing } from '../types/admin'
import { queryKeys } from '../../../lib/queryKeys'
import { listingKeys } from '../../marketplace/api/listingKeys'
import { getSessionGeneration, isCurrentSession } from '../../../lib/sessionCache'

export default function AdminListingsPage() {
  const queryClient = useQueryClient()
  const listingsQuery = useQuery<AdminListing[]>({
    queryKey: queryKeys.admin.listings('all'),
    queryFn: ({ signal }) => adminApi.getListings(signal),
  })
  const listings = listingsQuery.data ?? []
  const loading = listingsQuery.isLoading
  const fetchError = listingsQuery.error instanceof Error ? listingsQuery.error.message : ''
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedListing, setSelectedListing] = useState<AdminListing | null>(null)
  const removeMutation = useMutation({
    mutationFn: adminApi.removeListing,
    onMutate: () => ({ sessionGeneration: getSessionGeneration() }),
    onSuccess: (_result, id, context) => {
      if (!context || !isCurrentSession(context.sessionGeneration)) return
      queryClient.setQueryData<AdminListing[]>(queryKeys.admin.listings('all'), (current = []) =>
        current.filter((listing) => listing.id !== id),
      )
      void queryClient.invalidateQueries({ queryKey: listingKeys.all })
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.listings('flagged') })
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.dashboard })
    },
  })

  async function handleRemoveListing() {
    if (!selectedListing) return
    setActionError('')
    try {
      await removeMutation.mutateAsync(selectedListing.id)
      setSelectedListing(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to Flag listing.')
    }
  }

  const filtered = listings.filter((listing) =>
    `${listing.title} ${listing.seller_name} ${listing.college_name} ${listing.category_name ?? ''}`.toLowerCase().includes(search.toLowerCase().trim()),
  )
  const columns: AdminTableColumn<AdminListing>[] = [
    { key: 'item', heading: 'Item', render: (listing) => <div className="admin-user-cell"><strong>{listing.title}</strong><span>{listing.category_name ?? 'Uncategorized'} · {listing.college_name}</span></div> },
    { key: 'seller', heading: 'Seller', render: (listing) => listing.seller_name },
    { key: 'price', heading: 'Price', render: (listing) => listing.listing_type === 'free' ? 'Free' : `₹${Number(listing.price).toLocaleString('en-IN')}` },
    { key: 'status', heading: 'Status', render: (listing) => <AdminStatusBadge status={listing.status} /> },
    { key: 'created', heading: 'Created', render: (listing) => new Date(listing.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) },
    {
      key: 'action',
      heading: 'Action',
      render: (listing) => (
        <button
          className="admin-text-button is-danger"
          type="button"
          onClick={() => {
            setActionError('')
            setSelectedListing(listing)
          }}
        >
          Flag Listing
        </button>
      ),
    },
  ]

  return (
    <>
      <AdminPageHeader eyebrow="MARKETPLACE" title="Listings" description="Browse items currently available across campus communities." />
      {fetchError && <p className="admin-inline-error" role="alert">{fetchError}</p>}
      {actionError && <p className="admin-inline-error" role="alert">{actionError}</p>}
      <section className="admin-panel">
        <div className="admin-panel-toolbar">
          <span>{loading ? <Skeleton variant="text" width={75} height={14} style={{ display: 'inline-block' }} /> : `${listings.length} listings`}</span>
          <AdminSearchBar value={search} onChange={setSearch} placeholder="Search item, seller or campus" />
        </div>
        <AdminDataTable rows={filtered} columns={columns} getRowKey={(listing) => listing.id} loading={loading} error={fetchError} emptyMessage="No listings match this search." />
      </section>
      <AdminConfirmDialog
        open={Boolean(selectedListing)}
        title="Flag this listing?"
        message={selectedListing ? `"${selectedListing.title}" will be Hidden from the public marketplace. Its record will be retained.` : ''}
        confirmLabel="Flag listing"
        busy={removeMutation.isPending}
        onCancel={() => setSelectedListing(null)}
        onConfirm={() => void handleRemoveListing()}
      />
    </>
  )
}