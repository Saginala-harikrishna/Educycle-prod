import Skeleton from '../../../components/common/Skeleton'

/**
 * Full-page skeleton for ProductDetailPage.
 * Mirrors the product-detail-grid: gallery on the left, details panel on the right.
 */
export default function ProductDetailSkeleton() {
  return (
    <main className="product-detail-page" aria-hidden="true">
      {/* Header bar */}
      <header className="product-detail-header">
        {/* back button */}
        <Skeleton variant="circle" width={36} height={36} />
        {/* brand */}
        <Skeleton variant="text" width={90} height={14} style={{ justifySelf: 'center' }} />
        {/* header actions */}
        <div
          style={{
            display: 'inline-flex',
            gap: 10,
            justifySelf: 'end',
            alignItems: 'center',
          }}
        >
          <Skeleton variant="rect" width={80} height={34} borderRadius={24} />
          <Skeleton variant="rect" width={96} height={34} borderRadius={24} />
        </div>
      </header>

      {/* Content grid */}
      <div className="product-detail-grid">
        {/* Gallery column */}
        <div className="product-gallery">
          {/* Main image */}
          <Skeleton variant="rect" width="100%" height={420} borderRadius={10} />
          {/* Thumbnail strip */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 14,
              paddingInline: 4,
            }}
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="rect" width={72} height={72} borderRadius={8} />
            ))}
          </div>
        </div>

        {/* Details column */}
        <div
          className="product-details-panel"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          {/* Category */}
          <Skeleton variant="text" width={80} height={11} />
          {/* Title */}
          <Skeleton variant="text" width="90%" height={28} />
          <Skeleton variant="text" width="60%" height={28} style={{ marginTop: -6 }} />
          {/* Price */}
          <Skeleton variant="text" width={100} height={34} style={{ marginTop: 6 }} />
          {/* Condition + Location row */}
          <Skeleton variant="text" width="50%" height={14} />
          <Skeleton variant="text" width="40%" height={14} />
          {/* Divider area */}
          <Skeleton variant="rect" width="100%" height={1} borderRadius={0} style={{ opacity: 0.4, marginBlock: 8 }} />
          {/* Description */}
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton
              key={i}
              variant="text"
              width={i === 3 ? '55%' : '100%'}
              height={13}
              style={{ marginBottom: 4 }}
            />
          ))}
          {/* Seller chip */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <Skeleton variant="circle" width={36} height={36} />
            <div style={{ flex: 1 }}>
              <Skeleton variant="text" width="50%" height={13} style={{ marginBottom: 5 }} />
              <Skeleton variant="text" width="35%" height={11} />
            </div>
          </div>
        </div>
      </div>

      {/* Action footer */}
      <footer
        className="product-detail-actionbar"
        style={{ display: 'flex', alignItems: 'center', gap: 16 }}
      >
        <div className="product-action-summary" style={{ flex: 1 }}>
          <Skeleton variant="text" width="45%" height={15} style={{ marginBottom: 6 }} />
          <Skeleton variant="text" width="30%" height={12} />
        </div>
        <Skeleton variant="text" width={80} height={34} />
        <Skeleton variant="rect" width={140} height={46} borderRadius={8} />
        <Skeleton variant="rect" width={140} height={46} borderRadius={8} />
      </footer>
    </main>
  )
}
