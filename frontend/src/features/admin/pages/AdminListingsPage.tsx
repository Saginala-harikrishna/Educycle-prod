import { useEffect, useState } from 'react'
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
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    adminApi.getListings().then((data) => { if (active) setListings(data) })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load listings.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const filtered = listings.filter((listing) =>
    `${listing.title} ${listing.seller_name} ${listing.college_name} ${listing.category_name ?? ''}`.toLowerCase().includes(search.toLowerCase().trim()),
  )
  const columns: AdminTableColumn<AdminListing>[] = [
    { key: 'item', heading: 'Item', render: (listing) => <div className="admin-user-cell"><strong>{listing.title}</strong><span>{listing.category_name ?? 'Uncategorized'} · {listing.college_name}</span></div> },
    { key: 'seller', heading: 'Seller', render: (listing) => listing.seller_name },
    { key: 'price', heading: 'Price', render: (listing) => listing.listing_type === 'free' ? 'Free' : `₹${Number(listing.price).toLocaleString('en-IN')}` },
    { key: 'status', heading: 'Status', render: (listing) => <AdminStatusBadge status={listing.status} /> },
    { key: 'created', heading: 'Created', render: (listing) => new Date(listing.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) },
  ]

  return (
    <>
      <AdminPageHeader eyebrow="MARKETPLACE" title="Listings" description="Browse items currently available across campus communities." />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      <section className="admin-panel">
        <div className="admin-panel-toolbar">
          <span>{loading ? <Skeleton variant="text" width={75} height={14} style={{ display: 'inline-block' }} /> : `${listings.length} listings`}</span>
          <AdminSearchBar value={search} onChange={setSearch} placeholder="Search item, seller or campus" />
        </div>
        <AdminDataTable rows={filtered} columns={columns} getRowKey={(listing) => listing.id} loading={loading} error={error} emptyMessage="No listings match this search." />
      </section>
    </>
  )
}