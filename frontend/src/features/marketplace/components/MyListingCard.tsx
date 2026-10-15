import { Link } from 'react-router-dom'

export type MyListingImage = {
  id: string
  image_url: string
  sort_order: number
  created_at: string
}

export type MyListing = {
  id: string
  title: string
  description: string | null
  price: number | string
  listing_type: 'sale' | 'free'
  item_condition: 'new' | 'like_new' | 'good' | 'fair'
  status: 'draft' | 'active' | 'reserved' | 'sold' | 'removed'
  category_name: string | null
  college_name: string
  created_at: string
  images: MyListingImage[]
}

type MyListingCardProps = {
  listing: MyListing
}

function formatCondition(condition: MyListing['item_condition']): string {
  const labels: Record<MyListing['item_condition'], string> = {
    new: 'New',
    like_new: 'Like new',
    good: 'Good condition',
    fair: 'Fair condition',
  }

  return labels[condition]
}

function formatStatus(status: MyListing['status']): string {
  const labels: Record<MyListing['status'], string> = {
    draft: 'Draft',
    active: 'Active',
    reserved: 'Reserved',
    sold: 'Sold',
    removed: 'Removed',
  }

  return labels[status]
}

export default function MyListingCard({ listing }: MyListingCardProps) {
  const firstImage = [...listing.images].sort(
    (a, b) => a.sort_order - b.sort_order,
  )[0]

  return (
    <Link
      className={`my-listing-card${listing.status === 'sold' ? ' is-sold' : ''}`}
      to={`/my-listings/${listing.id}`}
      aria-label={`View listing: ${listing.title}`}
    >
      <div className="my-listing-image">
        {firstImage ? (
          <img
            src={firstImage.image_url}
            alt={listing.title}
            loading="lazy"
          />
        ) : (
          <div className="my-listing-image-placeholder">
            No image available
          </div>
        )}

        <span className={`my-listing-status status-${listing.status}`}>
          {formatStatus(listing.status)}
        </span>
      </div>

      <div className="my-listing-details">
        <p className="my-listing-category">
          {listing.category_name ?? 'Other'}
        </p>

        <h3>{listing.title}</h3>

        <p className="my-listing-condition">
          {formatCondition(listing.item_condition)}
        </p>

        <p className="my-listing-location">{listing.college_name}</p>

        <div className="my-listing-card-footer">
          <strong>
            {listing.listing_type === 'free'
              ? 'Free'
              : `₹${Number(listing.price).toLocaleString('en-IN')}`}
          </strong>

          <span>
            {new Date(listing.created_at).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </div>
      </div>
    </Link>
  )
}