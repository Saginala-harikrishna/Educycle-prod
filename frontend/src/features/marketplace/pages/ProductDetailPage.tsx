import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import ProductDetailsPanel, {
  conditionLabels,
} from '../components/ProductDetailsPanel'
import ProductImageGallery from '../components/ProductImageGallery'
import useCurrentUserName from '../hooks/useCurrentUserName'
import useCart from '../../cart/hooks/useCart'
import { listingKeys } from '../api/listingKeys'
import type { ListingDetail } from '../types/listingDetail'
import { apiFetch } from '../../../lib/api'
import './ProductDetailPage.css'

export default function ProductDetailPage() {
  const { listingId } = useParams<{ listingId: string }>()
  const navigate = useNavigate()
  const userName = useCurrentUserName()
  const { cart, addItem } = useCart()
  const [cartFeedback, setCartFeedback] = useState('')
  const [cartError, setCartError] = useState('')
  const [addingToCart, setAddingToCart] = useState(false)

  const {
    data: fetchedListing,
    isLoading: loading,
    error: queryError,
  } = useQuery<ListingDetail>({
    queryKey: listingKeys.detail(listingId ?? ''),
    enabled: Boolean(listingId),
    queryFn: async ({ signal }) => {
      if (!listingId) throw new Error('Listing ID is missing.')

      const response = await apiFetch(`/listings/${listingId}`, {
        method: 'GET',
        credentials: 'include',
        signal,
      })

      if (response.status === 404) {
        throw new Error(
          'This listing could not be found or is no longer available.',
        )
      }

      if (!response.ok) {
        throw new Error(`Unable to load listing (${response.status}).`)
      }

      const data: ListingDetail = await response.json()
      data.images.sort((a, b) => a.sort_order - b.sort_order)
      return data
    },
  })
  const listing = fetchedListing?.status === 'active' ? fetchedListing : null
  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Unable to load this listing.'
        : fetchedListing && fetchedListing.status !== 'active'
          ? 'This listing is no longer available.'
          : ''

  if (loading) {
    return (
      <main className="product-detail-state" role="status">
        Loading product...
      </main>
    )
  }

  if (error || !listing) {
    return (
      <main className="product-detail-state">
        <p role="alert">
          {error || 'This listing could not be found.'}
        </p>

        <button
          type="button"
          onClick={() => navigate('/marketplace')}
        >
          Back to marketplace
        </button>
      </main>
    )
  }

  const telegramUsername = listing.seller_telegram_username
    ?.trim()
    .replace(/^@/, '')

  const price = Number(listing.price)
  const alreadyInCart = cart?.items.some(
    (item) => item.listing.id === listing.id,
  ) ?? false

  async function addListingToCart() {
    if (!listing) return

    setAddingToCart(true)
    setCartError('')
    setCartFeedback('')
    try {
      await addItem(listing.id)
      setCartFeedback('Added to cart')
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Unable to add item to cart.')
    } finally {
      setAddingToCart(false)
    }
  }

  return (
    <main className="product-detail-page">
      <header className="product-detail-header">
        <button
          type="button"
          className="product-detail-back"
          onClick={() => navigate('/marketplace')}
        >
          <ArrowBackIcon fontSize="small" />
          Marketplace
        </button>
        <span className="product-detail-brand">EDUCYCLE</span>
        <button
          type="button"
          className="product-detail-account"
          aria-label={userName ? `Signed in as ${userName}` : 'Sign in'}
          title={userName ?? 'Sign in'}
          onClick={() => navigate(userName ? '/profile' : '/login')}
        >
          <span className="product-detail-account-icon" aria-hidden="true">
            <PersonOutlineOutlinedIcon fontSize="small" />
          </span>
          <span className="product-detail-user-name">
            {userName ?? 'Sign in'}
          </span>
        </button>
      </header>

      <div className="product-detail-grid">
        <ProductImageGallery
          key={listing.id}
          title={listing.title}
          images={listing.images}
        />
        <ProductDetailsPanel listing={listing} />
      </div>

      <footer className="product-detail-actionbar">
        <div className="product-action-summary">
          <strong>{listing.title}</strong>
          <span>
            {conditionLabels[listing.item_condition]} · {listing.college_name}
          </span>
        </div>
        <div className="product-action-price">
          <strong>{price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}</strong>
          <span>Listed by {listing.seller_name}</span>
        </div>
        <div className="product-cart-action-wrap">
          <button
            type="button"
            className="product-add-cart-button"
            disabled={addingToCart || alreadyInCart}
            onClick={() => void addListingToCart()}
          >
            {addingToCart ? 'Adding...' : alreadyInCart ? 'In cart' : 'Add to cart'}
          </button>
          {(cartFeedback || cartError) && (
            <span className={cartError ? 'product-cart-error' : 'product-cart-feedback'} role="status">
              {cartError || cartFeedback}
            </span>
          )}
        </div>
        {telegramUsername ? (
          <a
            className="product-contact-button"
            href={`https://t.me/${encodeURIComponent(telegramUsername)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Contact seller
            <span aria-hidden="true">↗</span>
          </a>
        ) : (
          <span className="product-contact-unavailable">
            Seller contact unavailable
          </span>
        )}
      </footer>
    </main>
  )
}
