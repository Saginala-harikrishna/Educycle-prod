import type { ListingDetail } from '../types/listingDetail'

type ProductDetailsPanelProps = {
  listing: ListingDetail
}

export const conditionLabels: Record<ListingDetail['item_condition'], string> = {
  new: 'New',
  like_new: 'Like new',
  good: 'Good condition',
  fair: 'Fair condition',
}

export default function ProductDetailsPanel({
  listing,
}: ProductDetailsPanelProps) {
  const price = Number(listing.price)

  return (
    <section className="product-detail-info" aria-label="Listing details">
      <p className="product-detail-eyebrow">
        {listing.category_name ?? 'Other'}
      </p>
      <h1>{listing.title}</h1>
      <p className="product-detail-price">
        {price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}
      </p>

      <div className="product-detail-facts">
        <div>
          <span>Condition</span>
          <strong>{conditionLabels[listing.item_condition]}</strong>
        </div>
        <div>
          <span>Located at</span>
          <strong>{listing.college_name}</strong>
        </div>
        <div>
          <span>Seller</span>
          <strong>{listing.seller_name}</strong>
        </div>
      </div>

      <section className="product-description">
        <h2>About this item</h2>

        <p>
          {listing.description?.trim() ||
            'The seller has not added a description for this item yet.'}
        </p>
      </section>
    </section>
  )
}