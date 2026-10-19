import Skeleton from '../../../components/common/Skeleton'

/**
 * Skeleton placeholder matching the layout of MyListingCard.
 */
export default function MyListingCardSkeleton() {
  return (
    <div
      className="my-listing-card"
      aria-hidden="true"
      style={{ pointerEvents: 'none', textDecoration: 'none', display: 'flex', flexDirection: 'column' }}
    >
      {/* Image area */}
      <div className="my-listing-image" style={{ position: 'relative' }}>
        <Skeleton variant="rect" width="100%" height="100%" borderRadius={0} />
        {/* Status badge */}
        <Skeleton
          variant="rect"
          width={58}
          height={22}
          borderRadius={4}
          style={{ position: 'absolute', top: 10, right: 10 }}
        />
      </div>

      {/* Details area */}
      <div className="my-listing-details">
        {/* Category */}
        <Skeleton variant="text" width={60} height={10} style={{ marginBottom: 8 }} />
        {/* Title */}
        <Skeleton variant="text" width="85%" height={15} style={{ marginBottom: 5 }} />
        <Skeleton variant="text" width="60%" height={15} style={{ marginBottom: 10 }} />
        {/* Condition */}
        <Skeleton variant="text" width={80} height={12} style={{ marginBottom: 6 }} />
        {/* Location */}
        <Skeleton variant="text" width={110} height={12} style={{ marginBottom: 16 }} />
        {/* Footer: price + date */}
        <div className="my-listing-card-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <Skeleton variant="text" width={50} height={14} />
          <Skeleton variant="text" width={70} height={12} />
        </div>
      </div>
    </div>
  )
}
