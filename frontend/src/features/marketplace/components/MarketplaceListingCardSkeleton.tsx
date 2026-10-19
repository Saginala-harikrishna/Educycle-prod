import Skeleton from '../../../components/common/Skeleton'

/**
 * Skeleton placeholder that matches the exact layout of MarketplaceListingCard.
 * Shown in a CSS grid identical to `.market-product-grid`.
 */
export default function MarketplaceListingCardSkeleton() {
  return (
    <article className="market-product-card" aria-hidden="true">
      {/* image area */}
      <div className="market-product-image" style={{ pointerEvents: 'none' }}>
        <Skeleton variant="rect" width="100%" height="100%" borderRadius={5} />
      </div>

      {/* info area */}
      <div className="market-product-info">
        {/* category pill */}
        <Skeleton variant="text" width="60px" height="10px" style={{ marginBottom: 10 }} />

        {/* title – two lines */}
        <Skeleton variant="text" width="100%" height="13px" style={{ marginBottom: 6 }} />
        <Skeleton variant="text" width="75%" height="13px" style={{ marginBottom: 14 }} />

        {/* price */}
        <Skeleton variant="text" width="70px" height="19px" style={{ marginBottom: 5 }} />

        {/* condition */}
        <Skeleton variant="text" width="90px" height="12px" style={{ marginBottom: 10 }} />

        {/* location */}
        <Skeleton variant="text" width="110px" height="12px" />
      </div>
    </article>
  )
}
