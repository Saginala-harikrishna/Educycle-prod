import { Link } from 'react-router-dom'
import { responsiveCloudinarySources } from '../../../lib/cloudinaryImages'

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
  status: 'draft' | 'active' | 'reserved' | 'sold' | 'removed' | 'Flagged'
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
  return status.toLowerCase() === 'flagged'
    ? 'Flagged'
    : status.charAt(0).toUpperCase() + status.slice(1)
}

export default function MyListingCard({ listing }: MyListingCardProps) {
  const normalizedStatus = listing.status.toLowerCase()
  const firstImage = [...listing.images].sort(
    (a, b) => a.sort_order - b.sort_order,
  )[0]

  return (
    <Link
      className={`my-listing-card${listing.status === 'sold' ? ' is-sold' : ''}${normalizedStatus === 'flagged' ? ' is-flagged' : ''}`}
      to={`/my-listings/${listing.id}`}
      aria-label={`View listing: ${listing.title}`}
    >
      <div className="my-listing-image">
        {firstImage ? (
          <img
            {...responsiveCloudinarySources(firstImage.image_url, [400, 800])}
            sizes="(max-width: 600px) 100vw, 340px"
            alt={listing.title}
            width={800}
            height={533}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="my-listing-image-placeholder">
            No image available
          </div>
        )}

        <span className={`my-listing-status status-${normalizedStatus}`}>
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