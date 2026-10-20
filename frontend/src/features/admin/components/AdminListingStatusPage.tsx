import { useEffect, useState } from 'react'
import AdminConfirmDialog from './AdminConfirmDialog'
import AdminDataTable, { type AdminTableColumn } from './AdminDataTable'
import AdminPageHeader from './AdminPageHeader'
import AdminSearchBar from './AdminSearchBar'
import AdminStatusBadge from './AdminStatusBadge'
import Skeleton from '../../../components/common/Skeleton'
import { adminApi } from '../services/adminApi'
import type { AdminListing } from '../types/admin'

type ListingStatusView = 'sold' | 'flagged'

const viewConfig = {
  sold: {
    eyebrow: 'MARKETPLACE',
    title: 'Sold Listings',
    description: 'Review items marked as sold across campus communities.',
    emptyMessage: 'No sold listings found.',
    fetchListings: adminApi.getSoldListings,
  },
  flagged: {
    eyebrow: 'TRUST & SAFETY',
    title: 'Flagged Listings',
    description: 'Review listings hidden from the public marketplace.',
    emptyMessage: 'No flagged listings found.',
    fetchListings: adminApi.getFlaggedListings,
  },
} satisfies Record<ListingStatusView, {
  eyebrow: string
  title: string
  description: string
  emptyMessage: string
  fetchListings: () => Promise<AdminListing[]>
}>

export default function AdminListingStatusPage({ status }: { status: ListingStatusView }) {
  const config = viewConfig[status]
  const [listings, setListings] = useState<AdminListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [updatingListingId, setUpdatingListingId] = useState<string | null>(null)
  const [selectedListing, setSelectedListing] = useState<AdminListing | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    config.fetchListings()
      .then((data) => { if (active) setListings(data) })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load listings.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [config])

  const filtered = listings.filter((listing) =>
    `${listing.title} ${listing.seller_name} ${listing.college_name} ${listing.category_name ?? ''}`
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  )

  async function markAsActive() {
    if (!selectedListing) return

    const listing = selectedListing
    setUpdatingListingId(listing.id)
    setActionError('')
    try {
      await adminApi.unflagListing(listing.id)
      setListings((current) => current.filter((item) => item.id !== listing.id))
      setSelectedListing(null)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to mark listing as active.')
      setSelectedListing(null)
    } finally {
      setUpdatingListingId(null)
    }
  }

  const columns: AdminTableColumn<AdminListing>[] = [
    {
      key: 'item',
      heading: 'Item',
      render: (listing) => (
        <div className="admin-user-cell">
          <strong>{listing.title}</strong>
          <span>{listing.category_name ?? 'Uncategorized'} · {listing.college_name}</span>
        </div>
      ),
    },
    { key: 'seller', heading: 'Seller', render: (listing) => listing.seller_name },
    {
      key: 'price',
      heading: 'Price',
      render: (listing) => listing.listing_type === 'free'
        ? 'Free'
        : `₹${Number(listing.price).toLocaleString('en-IN')}`,
    },
    { key: 'status', heading: 'Status', render: (listing) => <AdminStatusBadge status={listing.status} /> },
    {
      key: 'created',
      heading: 'Created',
      render: (listing) => new Date(listing.created_at).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
      }),
    },
  ]

  if (status === 'flagged') {
    columns.push({
      key: 'action',
      heading: 'Action',
      render: (listing) => (
        <button
          className="admin-text-button"
          type="button"
          disabled={Boolean(updatingListingId)}
          onClick={() => setSelectedListing(listing)}
        >
          Mark as active
        </button>
      ),
    })
  }

  return (
    <>
      <AdminPageHeader eyebrow={config.eyebrow} title={config.title} description={config.description} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {actionError && <p className="admin-inline-error" role="alert">{actionError}</p>}
      <section className="admin-panel">
        <div className="admin-panel-toolbar">
          <span>{loading
            ? <Skeleton variant="text" width={75} height={14} style={{ display: 'inline-block' }} />
            : `${listings.length} listings`}</span>
          <AdminSearchBar value={search} onChange={setSearch} placeholder="Search item, seller or campus" />
        </div>
        <AdminDataTable
          rows={filtered}
          columns={columns}
          getRowKey={(listing) => listing.id}
          loading={loading}
          error={error}
          emptyMessage={config.emptyMessage}
        />
      </section>
      <AdminConfirmDialog
        open={Boolean(selectedListing)}
        title="Are you sure?"
        message={selectedListing ? `Mark “${selectedListing.title}” as active? It will be visible in the marketplace again.` : ''}
        confirmLabel="Mark as active"
        busy={Boolean(updatingListingId)}
        onCancel={() => setSelectedListing(null)}
        onConfirm={() => void markAsActive()}
      />
    </>
  )
}