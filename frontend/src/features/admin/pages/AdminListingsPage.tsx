import { useEffect, useState } from 'react'
import AdminConfirmDialog from '../components/AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import AdminStatusBadge from '../components/AdminStatusBadge'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminListing } from '../types/admin'

export default function AdminListingsPage() {
  const [listings, setListings] = useState<AdminListing[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedListing, setSelectedListing] = useState<AdminListing | null>(null)
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    let active = true
    adminApi.getListings().then((data) => { if (active) setListings(data) })
      .catch((reason: unknown) => { if (active) setFetchError(reason instanceof Error ? reason.message : 'Unable to load listings.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function handleRemoveListing() {
    if (!selectedListing) return
    setRemoving(true)
    setActionError('')
    try {
      await adminApi.removeListing(selectedListing.id)
      setListings((current) => current.filter((listing) => listing.id !== selectedListing.id))
      setSelectedListing(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to Flag listing.')
    } finally {
      setRemoving(false)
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
        busy={removing}
        onCancel={() => setSelectedListing(null)}
        onConfirm={() => void handleRemoveListing()}
      />
    </>
  )
}