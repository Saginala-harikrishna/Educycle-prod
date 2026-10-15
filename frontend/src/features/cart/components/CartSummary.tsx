import type { CartItem } from '../types/cart'

type CartSummaryProps = {
  items: CartItem[]
  clearing: boolean
  onClear: () => void
}

export default function CartSummary({ items, clearing, onClear }: CartSummaryProps) {
  const availableItems = items.filter((item) => item.is_available)
  const total = availableItems.reduce((sum, item) => {
    return sum + (item.listing.listing_type === 'free'
      ? 0
      : Number(item.listing.price))
  }, 0)

  return (
    <aside className="cart-summary" aria-label="Cart summary">
      <div className="cart-summary-heading">
        <h2>Summary</h2>
        <span>{items.length} {items.length === 1 ? 'item' : 'items'}</span>
      </div>
      <div className="cart-summary-row">
        <span>Available items</span>
        <strong>{availableItems.length}</strong>
      </div>
      <div className="cart-summary-total">
        <span>Listed total</span>
        <strong>₹{total.toLocaleString('en-IN')}</strong>
      </div>
      <p className="cart-summary-note">
        Contact sellers directly to arrange a purchase. Unavailable items are excluded.
      </p>
      <button
        type="button"
        className="cart-clear-button"
        disabled={clearing || items.length === 0}
        onClick={onClear}
      >
        {clearing ? 'Clearing...' : 'Clear cart'}
      </button>
    </aside>
  )
}