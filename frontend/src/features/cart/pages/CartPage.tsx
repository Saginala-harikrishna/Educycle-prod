import { useState } from 'react'
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import { Link } from 'react-router-dom'
import MarketplaceHeader from '../../marketplace/components/MarketplaceHeader'
import CartItem from '../components/CartItem'
import CartSummary from '../components/CartSummary'
import CartSkeleton from '../components/CartSkeleton'
import useCart from '../hooks/useCart'
import Seo from '../../../components/common/Seo'
import './CartPage.css'

export default function CartPage() {
  const [search, setSearch] = useState('')
  const [actionError, setActionError] = useState('')
  const { cart, isLoading, error, removeItem, clearCart, refetch } = useCart()
  const [pendingItemId, setPendingItemId] = useState<string | null>(null)
  const [clearing, setClearing] = useState(false)
  const items = cart?.items ?? []

  async function remove(itemId: string) {
    setPendingItemId(itemId)
    setActionError('')
    try {
      await removeItem(itemId)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to remove item.')
    } finally {
      setPendingItemId(null)
    }
  }

  async function clear() {
    setClearing(true)
    setActionError('')
    try {
      await clearCart()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to clear cart.')
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="marketplace-page cart-page-shell">
      <Seo title="Your Cart" noIndex />
      <MarketplaceHeader
        search={search}
        onSearchChange={setSearch}
      />
      <main className="cart-page">
        <header className="cart-page-header">
          <div>
            <p className="cart-page-eyebrow">YOUR SELECTION</p>
            <h1>Your cart</h1>
          </div>
          <span className="cart-page-count">{isLoading ? '' : `${items.length} items`}</span>
        </header>

        {actionError && <p className="cart-error" role="alert">{actionError}</p>}

        {isLoading ? (
          <CartSkeleton />
        ) : error ? (
          <div className="cart-state cart-error-state" role="alert">
            <p>{error}</p>
            <button type="button" onClick={refetch}>Try again</button>
            <Link to="/login">Sign in</Link>
          </div>
        ) : items.length === 0 ? (
          <div className="cart-empty">
            <ShoppingCartOutlinedIcon aria-hidden="true" />
            <h2>Your cart is empty</h2>
            <p>Save interesting campus finds here while you decide.</p>
            <Link to="/marketplace">Explore the marketplace</Link>
          </div>
        ) : (
          <div className="cart-layout">
            <section className="cart-items" aria-label="Cart items">
              {items.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  removing={pendingItemId === item.id}
                  onRemove={(itemId) => void remove(itemId)}
                />
              ))}
            </section>
            <CartSummary
              items={items}
              clearing={clearing}
              onClear={() => void clear()}
            />
          </div>
        )}
      </main>
    </div>
  )
}