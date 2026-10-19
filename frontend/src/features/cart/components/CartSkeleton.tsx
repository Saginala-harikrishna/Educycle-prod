import Skeleton from '../../../components/common/Skeleton'

/**
 * Skeleton for a single CartItem row.
 */
function CartItemSkeleton() {
  return (
    <article
      className="cart-item"
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      {/* image */}
      <div className="cart-item-image">
        <Skeleton variant="rect" width="100%" height="100%" borderRadius={0} />
      </div>

      {/* content */}
      <div className="cart-item-content">
        <Skeleton variant="text" width={60} height={10} style={{ marginBottom: 8 }} />
        <Skeleton variant="text" width="75%" height={16} style={{ marginBottom: 6 }} />
        <Skeleton variant="text" width="50%" height={16} style={{ marginBottom: 9 }} />
        <Skeleton variant="text" width={90} height={11} style={{ marginBottom: 6 }} />
        <Skeleton variant="text" width={60} height={11} />
      </div>

      {/* actions */}
      <div className="cart-item-actions">
        <Skeleton variant="text" width={50} height={16} />
        <Skeleton variant="rect" width={80} height={30} borderRadius={4} />
      </div>
    </article>
  )
}

/**
 * Skeleton for the CartSummary panel.
 */
function CartSummarySkeleton() {
  return (
    <div className="cart-summary" aria-hidden="true">
      <div className="cart-summary-heading">
        <Skeleton variant="text" width={100} height={17} />
        <Skeleton variant="text" width={40} height={12} />
      </div>
      <div className="cart-summary-row" style={{ paddingBlock: 16 }}>
        <Skeleton variant="text" width={80} height={13} />
        <Skeleton variant="text" width={60} height={13} />
      </div>
      <div className="cart-summary-total" style={{ paddingTop: 14 }}>
        <Skeleton variant="text" width={60} height={13} />
        <Skeleton variant="text" width={70} height={20} />
      </div>
      <Skeleton variant="rect" width="100%" height={38} borderRadius={2} style={{ marginTop: 12 }} />
    </div>
  )
}

/**
 * Full cart page skeleton showing 3 item rows + summary panel.
 */
export default function CartSkeleton() {
  return (
    <div className="cart-layout" aria-busy="true" aria-label="Loading cart">
      <section className="cart-items" aria-label="Loading cart items">
        {Array.from({ length: 3 }).map((_, i) => (
          <CartItemSkeleton key={i} />
        ))}
      </section>
      <CartSummarySkeleton />
    </div>
  )
}
