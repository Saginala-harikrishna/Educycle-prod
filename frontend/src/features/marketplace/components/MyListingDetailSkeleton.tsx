import Skeleton from '../../../components/common/Skeleton'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import '../pages/ProductDetailPage.css'
import '../pages/MyListingDetailPage.css'

/**
 * Skeleton placeholder for the seller's MyListingDetailPage.
 * Matches the exact gallery, product panel, and seller management section.
 * Reference: https://mui.com/material-ui/react-skeleton/
 */
export default function MyListingDetailSkeleton() {
  return (
    <main
      className="product-detail-page my-listing-detail-page"
      aria-busy="true"
      aria-label="Loading listing details"
    >
      {/* Header bar */}
      <header className="product-detail-header">
        <span className="product-detail-back" style={{ pointerEvents: 'none', opacity: 0.7 }}>
          <ArrowBackIcon fontSize="small" />
          My Listings
        </span>

        <span className="product-detail-brand">EDUCYCLE</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifySelf: 'end' }}>
          <Skeleton variant="circular" width={32} height={32} />
          <Skeleton variant="text" width={90} height={14} />
        </div>
      </header>

      {/* Grid: Gallery + Details */}
      <div className="product-detail-grid">
        {/* Gallery column */}
        <div className="product-gallery">
          <Skeleton variant="rectangular" width="100%" height={420} borderRadius={10} />
          <div
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 14,
              paddingInline: 4,
            }}
          >
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} variant="rounded" width={72} height={72} borderRadius={8} />
            ))}
          </div>
        </div>

        {/* Details column */}
        <section className="product-detail-info" aria-hidden="true">
          <Skeleton variant="text" width={80} height={12} style={{ marginBottom: 12 }} />
          <Skeleton variant="text" width="85%" height={32} style={{ marginBottom: 6 }} />
          <Skeleton variant="text" width="55%" height={32} style={{ marginBottom: 16 }} />
          <Skeleton variant="text" width={110} height={34} style={{ marginBottom: 24 }} />

          <div className="product-detail-facts">
            <div>
              <Skeleton variant="text" width={60} height={11} style={{ marginBottom: 6 }} />
              <Skeleton variant="text" width={80} height={14} />
            </div>
            <div>
              <Skeleton variant="text" width={60} height={11} style={{ marginBottom: 6 }} />
              <Skeleton variant="text" width={120} height={14} />
            </div>
            <div>
              <Skeleton variant="text" width={60} height={11} style={{ marginBottom: 6 }} />
              <Skeleton variant="text" width={90} height={14} />
            </div>
          </div>

          <section className="product-description" style={{ marginTop: 24 }}>
            <Skeleton variant="text" width={140} height={18} style={{ marginBottom: 12 }} />
            <Skeleton variant="text" width="100%" height={14} style={{ marginBottom: 6 }} />
            <Skeleton variant="text" width="95%" height={14} style={{ marginBottom: 6 }} />
            <Skeleton variant="text" width="70%" height={14} />
          </section>
        </section>
      </div>

      {/* Seller controls section */}
      <section className="listing-management" aria-hidden="true">
        <div className="listing-management-heading">
          <div>
            <Skeleton variant="text" width={120} height={11} style={{ marginBottom: 8 }} />
            <Skeleton variant="text" width={200} height={24} style={{ marginBottom: 6 }} />
            <Skeleton variant="text" width={260} height={13} />
          </div>

          <Skeleton variant="rounded" width={80} height={28} borderRadius={14} />
        </div>

        <div className="listing-management-actions" style={{ marginTop: 20 }}>
          <Skeleton variant="rounded" width={120} height={40} borderRadius={6} />
          <Skeleton variant="rounded" width={130} height={40} borderRadius={6} />
          <Skeleton variant="rounded" width={130} height={40} borderRadius={6} />
        </div>

        <div className="listing-management-summary" style={{ marginTop: 24 }}>
          <Skeleton variant="text" width={220} height={16} />
          <Skeleton variant="text" width={90} height={20} />
        </div>
      </section>
    </main>
  )
}
